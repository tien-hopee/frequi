<script setup lang="ts">
import type { Trade } from '@/types';
import type { MarketInterval } from '@/utils/binanceMarket';
import type { TradeMarker } from '@/utils/charts/marketChartOptions';
import type { MarketChartTheme } from '@/composables/useLightweightMarketChart';
import { priceDecimalsFor, supportedIntervals, toBinanceSymbol } from '@/utils/binanceMarket';
import { MA_COLORS, formatCandleTime, movingAverages } from '@/utils/charts/marketChartOptions';

const props = defineProps<{ pair: string; trades: Trade[] }>();

const { t } = useI18n();
const settingsStore = useSettingsStore();
const colorStore = useColorStore();

const INTERVAL_LABELS: Record<MarketInterval, string> = {
  '1s': '1s',
  '1m': '1m',
  '15m': '15m',
  '1h': '1H',
  '4h': '4H',
  '1d': '1D',
  '1w': '1W',
};

const interval = useStorage<MarketInterval>('ftMarketChartInterval', '15m');
const intervals = computed(() => supportedIntervals(toBinanceSymbol(props.pair).market));
watch(
  intervals,
  (list) => {
    if (!list.includes(interval.value)) interval.value = '15m';
  },
  { immediate: true },
);

const { candles, lastPrice, direction, loading, error } = useBinanceKlines(
  () => props.pair,
  interval,
  () => !!props.pair,
);
const { tickerFor } = useBinanceTickers(
  () => (props.pair ? [props.pair] : []),
  () => !!props.pair,
);
const ticker = computed(() => tickerFor(props.pair));
const priceDecimals = computed(() =>
  priceDecimalsFor(lastPrice.value ?? ticker.value?.lastPrice ?? 1),
);

const markers = computed<TradeMarker[]>(() =>
  props.trades
    .filter((trade) => trade.pair === props.pair)
    .flatMap((trade) => [
      { time: trade.open_timestamp, price: trade.open_rate, kind: 'entry' as const },
      ...(trade.close_timestamp && trade.close_rate
        ? [{ time: trade.close_timestamp, price: trade.close_rate, kind: 'exit' as const }]
        : []),
    ]),
);

// Panel surface and grey tones of the exchange theme (see styles/tailwind.css).
const chartTheme = computed<MarketChartTheme>(() =>
  settingsStore.isDarkTheme
    ? {
        background: '#181A20',
        text: '#848E9C',
        grid: '#1E2329',
        border: '#2B3139',
        up: colorStore.colorUp,
        down: colorStore.colorDown,
      }
    : {
        background: '#FAFAFA',
        text: '#707A8A',
        grid: '#F0F1F3',
        border: '#EAECEF',
        up: colorStore.colorUp,
        down: colorStore.colorDown,
      },
);

const chartEl = useTemplateRef<HTMLElement>('chartEl');
const { hoverIndex } = useLightweightMarketChart({
  container: chartEl,
  candles,
  interval,
  markers,
  theme: chartTheme,
  priceDecimals,
  labels: () => ({ entry: t('market.botEntry'), exit: t('market.botExit') }),
});

// OHLC line follows the hovered candle, or the latest one when the mouse leaves the chart.
const activeIndex = computed(() => hoverIndex.value ?? candles.value.length - 1);
const activeCandle = computed(() => candles.value[activeIndex.value]);
const maValues = computed(() =>
  movingAverages(candles.value).map(({ period, values }) => ({
    period,
    value: values[activeIndex.value],
    color: MA_COLORS[period],
  })),
);

const ohlc = computed(() => {
  const c = activeCandle.value;
  if (!c) return [];
  const d = priceDecimals.value;
  return [
    { label: t('market.open'), value: c.open.toFixed(d) },
    { label: t('market.high'), value: c.high.toFixed(d) },
    { label: t('market.low'), value: c.low.toFixed(d) },
    { label: t('market.close'), value: c.close.toFixed(d) },
    { label: t('market.change'), value: `${(((c.close - c.open) / c.open) * 100).toFixed(2)}%` },
  ];
});
const activeIsUp = computed(() =>
  activeCandle.value ? activeCandle.value.close >= activeCandle.value.open : true,
);
</script>

<template>
  <div class="flex flex-col h-full">
    <MarketTickerBar
      :pair="pair"
      :last-price="lastPrice"
      :direction="direction"
      :price-decimals="priceDecimals"
      :ticker="ticker"
    />

    <div class="flex items-center gap-1 px-3 py-1.5 border-b border-default text-sm">
      <span class="text-muted me-1">{{ t('market.time') }}</span>
      <button
        v-for="iv in intervals"
        :key="iv"
        type="button"
        class="px-2 py-0.5 rounded-md transition-colors"
        :class="
          iv === interval
            ? 'text-primary font-semibold bg-elevated'
            : 'text-muted hover:text-default'
        "
        :aria-pressed="iv === interval"
        @click="interval = iv"
      >
        {{ INTERVAL_LABELS[iv] }}
      </button>
      <UIcon v-if="loading" name="i-mdi-loading" class="animate-spin text-muted ms-2" />
      <span v-if="error" class="ms-2 text-xs text-(--color-loss)">{{
        t('market.loadFailed')
      }}</span>
    </div>

    <div
      v-if="activeCandle"
      class="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 pt-1.5 text-xs"
    >
      <span class="text-muted">{{ formatCandleTime(activeCandle.time, interval) }}</span>
      <span v-for="item in ohlc" :key="item.label">
        <span class="text-muted">{{ item.label }}</span>
        <span class="ms-1" :class="activeIsUp ? 'text-(--color-profit)' : 'text-(--color-loss)'">{{
          item.value
        }}</span>
      </span>
      <span v-for="ma in maValues" :key="ma.period" :style="{ color: ma.color }">
        MA({{ ma.period }})
        {{ typeof ma.value === 'number' ? ma.value.toFixed(priceDecimals) : '—' }}
      </span>
    </div>

    <div class="grow min-h-0 relative">
      <div ref="chartEl" class="absolute inset-0" />
    </div>
  </div>
</template>
