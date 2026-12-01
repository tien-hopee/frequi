import type { MaybeRefOrGetter } from 'vue';
import type { MarketCandle, MarketInterval } from '@/utils/binanceMarket';
import {
  fetchKlines,
  klineStreamUrl,
  mergeCandle,
  parseWsKline,
  toBinanceSymbol,
} from '@/utils/binanceMarket';

const HISTORY_LIMIT = 500;
const MAX_CANDLES = 1000;
const RECONNECT_BASE_MS = 1_000;
const RECONNECT_MAX_MS = 30_000;

export type PriceDirection = 'up' | 'down' | 'flat';

/**
 * Candles of one pair from Binance: history over REST, then live updates over websocket.
 * Reconnects with backoff when the stream drops; closes when pair, interval or `enabled` change
 * and when the owning component unmounts.
 */
export function useBinanceKlines(
  pair: MaybeRefOrGetter<string>,
  interval: MaybeRefOrGetter<MarketInterval>,
  enabled: MaybeRefOrGetter<boolean>,
) {
  const candles = shallowRef<MarketCandle[]>([]);
  const loading = ref(false);
  const error = ref<string>();
  /** Direction of the latest price versus the previous tick, for green/red price display. */
  const direction = ref<PriceDirection>('flat');
  const lastPrice = computed(() => candles.value[candles.value.length - 1]?.close);

  let socket: WebSocket | undefined;
  let reconnectTimer: number | undefined;
  let reconnectDelay = RECONNECT_BASE_MS;
  // Bumped on every (re)start so callbacks from an old pair/interval are ignored.
  let generation = 0;

  function stop() {
    generation += 1;
    loading.value = false;
    window.clearTimeout(reconnectTimer);
    reconnectTimer = undefined;
    if (socket) {
      socket.onclose = null;
      socket.close();
      socket = undefined;
    }
  }

  function applyCandle(candle: MarketCandle) {
    const previous = lastPrice.value;
    candles.value = mergeCandle(candles.value, candle, MAX_CANDLES);
    if (previous !== undefined && candle.close !== previous) {
      direction.value = candle.close > previous ? 'up' : 'down';
    }
  }

  function connect(currentGeneration: number) {
    const target = toBinanceSymbol(toValue(pair));
    socket = new WebSocket(klineStreamUrl(target, toValue(interval)));
    socket.onopen = () => {
      reconnectDelay = RECONNECT_BASE_MS;
    };
    socket.onmessage = (event: MessageEvent<string>) => {
      if (currentGeneration !== generation) return;
      try {
        const message = JSON.parse(event.data) as { k?: Parameters<typeof parseWsKline>[0] };
        if (message.k) applyCandle(parseWsKline(message.k));
      } catch (e) {
        console.warn('Binance kline message could not be parsed', e);
      }
    };
    socket.onclose = () => {
      if (currentGeneration !== generation) return;
      reconnectTimer = window.setTimeout(() => connect(currentGeneration), reconnectDelay);
      reconnectDelay = Math.min(reconnectDelay * 2, RECONNECT_MAX_MS);
    };
  }

  async function start() {
    stop();
    candles.value = [];
    direction.value = 'flat';
    if (!toValue(enabled) || !toValue(pair)) return;
    const currentGeneration = generation;
    loading.value = true;
    try {
      const history = await fetchKlines(
        toBinanceSymbol(toValue(pair)),
        toValue(interval),
        HISTORY_LIMIT,
      );
      if (currentGeneration !== generation) return;
      candles.value = history;
      error.value = undefined;
      connect(currentGeneration);
    } catch (e) {
      if (currentGeneration !== generation) return;
      error.value = e instanceof Error ? e.message : String(e);
      console.warn('Binance klines failed', e);
    } finally {
      if (currentGeneration === generation) loading.value = false;
    }
  }

  watch(() => [toValue(pair), toValue(interval), toValue(enabled)], start, { immediate: true });
  onScopeDispose(stop);

  return { candles, lastPrice, direction, loading, error, reload: start };
}
