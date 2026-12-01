import type { MaybeRefOrGetter } from 'vue';
import type { MarketTicker, OrderBook } from '@/utils/binanceMarket';
import { fetch24hTickers, fetchOrderBook, toBinanceSymbol } from '@/utils/binanceMarket';

const TICKER_REFRESH_MS = 10_000;
const ORDER_BOOK_REFRESH_MS = 2_000;

/** Market data only makes sense when the selected bot trades on Binance. */
export function useIsBinanceBot() {
  const botStore = useBotStore();
  return computed(() => botStore.activeBot?.botState?.exchange?.toLowerCase() === 'binance');
}

/** The selected pair, or the first whitelisted pair before the user picks one. */
export function useMarketPair() {
  const botStore = useBotStore();
  return computed(
    () => botStore.activeBot?.selectedPair || botStore.activeBot?.whitelist?.[0] || '',
  );
}

/**
 * 24h tickers for a list of pairs, refreshed every 10s while `enabled` is true.
 * On a network error the last good data is kept and `error` is set.
 */
export function useBinanceTickers(
  pairs: MaybeRefOrGetter<string[]>,
  enabled: MaybeRefOrGetter<boolean>,
) {
  const tickers = shallowRef(new Map<string, MarketTicker>());
  const error = ref<string>();

  async function refresh() {
    const list = toValue(pairs);
    if (!toValue(enabled) || list.length === 0) return;
    try {
      tickers.value = await fetch24hTickers(list);
      error.value = undefined;
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e);
      console.warn('Binance 24h tickers failed', e);
    }
  }

  useIntervalFn(refresh, TICKER_REFRESH_MS, { immediateCallback: true });
  watch(() => [toValue(pairs).join(','), toValue(enabled)], refresh);

  function tickerFor(pair: string): MarketTicker | undefined {
    return tickers.value.get(toBinanceSymbol(pair).symbol);
  }

  return { tickers, tickerFor, error, refresh };
}

/** Order book of one pair, refreshed every 2s while `enabled` is true. */
export function useBinanceOrderBook(
  pair: MaybeRefOrGetter<string>,
  enabled: MaybeRefOrGetter<boolean>,
  depth = 10,
) {
  const orderBook = shallowRef<OrderBook>({ bids: [], asks: [] });
  const error = ref<string>();

  async function refresh() {
    const current = toValue(pair);
    if (!toValue(enabled) || !current) return;
    try {
      const book = await fetchOrderBook(toBinanceSymbol(current), depth);
      // Drop a late answer for a pair that is no longer selected.
      if (toValue(pair) === current) {
        orderBook.value = book;
        error.value = undefined;
      }
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e);
      console.warn('Binance order book failed', e);
    }
  }

  useIntervalFn(refresh, ORDER_BOOK_REFRESH_MS, { immediateCallback: true });
  watch(
    () => toValue(pair),
    () => {
      orderBook.value = { bids: [], asks: [] };
      refresh();
    },
  );

  return { orderBook, error, refresh };
}
