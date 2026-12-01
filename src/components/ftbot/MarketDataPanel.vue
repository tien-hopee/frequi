<script setup lang="ts">
import type { OrderBookLevel } from '@/utils/binanceMarket';

const BOOK_DEPTH = 10;

const { t } = useI18n();
const isBinanceBot = useIsBinanceBot();

const pair = useMarketPair();
const pairs = computed(() => (pair.value ? [pair.value] : []));
const { tickerFor, error: tickerError } = useBinanceTickers(pairs, isBinanceBot);
const { orderBook, error: bookError } = useBinanceOrderBook(pair, isBinanceBot, BOOK_DEPTH);

const ticker = computed(() => (pair.value ? tickerFor(pair.value) : undefined));
const coin = computed(() => splitTradePair(pair.value ?? ''));

interface BookRow extends OrderBookLevel {
  total: number;
  /** Share of the largest cumulative total on this side, 0-100. */
  depthPercent: number;
}

/** Adds a running total per level so each row can show its cumulative depth bar. */
function withDepth(levels: OrderBookLevel[]): BookRow[] {
  const totals = levels.reduce<number[]>(
    (acc, level) => [...acc, (acc[acc.length - 1] ?? 0) + level.amount],
    [],
  );
  const max = totals[totals.length - 1] || 1;
  return levels.map((level, i) => ({
    ...level,
    total: totals[i] ?? 0,
    depthPercent: ((totals[i] ?? 0) / max) * 100,
  }));
}

// Asks are shown best-price-last so the spread sits in the middle, like an exchange book.
const askRows = computed(() => withDepth(orderBook.value.asks).reverse());
const bidRows = computed(() => withDepth(orderBook.value.bids));

const stats = computed(() => {
  const tk = ticker.value;
  if (!tk) return [];
  return [
    { label: t('market.high24h'), value: formatPrice(tk.highPrice, 8) },
    { label: t('market.low24h'), value: formatPrice(tk.lowPrice, 8) },
    {
      label: t('market.volume24h', { asset: coin.value.baseCurrency }),
      value: formatNumber(tk.volume, 2),
    },
    {
      label: t('market.volume24h', { asset: coin.value.quoteCurrency }),
      value: formatNumber(tk.quoteVolume, 0),
    },
  ];
});

const isUp = computed(() => (ticker.value?.changePercent ?? 0) >= 0);
</script>

<template>
  <div class="p-2 flex flex-col gap-3">
    <p v-if="!isBinanceBot" class="text-sm text-muted p-2">{{ t('market.binanceOnly') }}</p>
    <p v-else-if="!pair" class="text-sm text-muted p-2">{{ t('market.selectPair') }}</p>

    <template v-else>
      <div class="flex items-center gap-3">
        <CoinIcon :symbol="coin.baseCurrency" :size="28" />
        <div class="flex flex-col">
          <span class="font-semibold text-highlighted"
            >{{ coin.baseCurrency
            }}<span class="text-muted font-normal">/{{ coin.quoteCurrency }}</span></span
          >
          <span v-if="ticker" class="flex items-baseline gap-2">
            <span
              class="text-xl font-semibold"
              :class="isUp ? 'text-(--color-profit)' : 'text-(--color-loss)'"
              >{{ formatPrice(ticker.lastPrice, 8) }}</span
            >
            <span class="text-sm" :class="isUp ? 'text-(--color-profit)' : 'text-(--color-loss)'"
              >{{ isUp ? '+' : '' }}{{ formatPercent(ticker.changePercent / 100, 2) }}</span
            >
          </span>
        </div>
      </div>

      <dl v-if="stats.length" class="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        <div v-for="stat in stats" :key="stat.label" class="flex flex-col">
          <dt class="text-xs text-muted">{{ stat.label }}</dt>
          <dd class="text-default">{{ stat.value }}</dd>
        </div>
      </dl>

      <section :aria-label="t('market.orderBook')" class="text-xs">
        <div class="grid grid-cols-3 px-2 pb-1 text-muted">
          <span>{{ t('market.price', { asset: coin.quoteCurrency }) }}</span>
          <span class="text-end">{{ t('market.amount', { asset: coin.baseCurrency }) }}</span>
          <span class="text-end">{{ t('market.total') }}</span>
        </div>
        <div
          v-for="row in askRows"
          :key="`ask-${row.price}`"
          class="relative grid grid-cols-3 px-2 py-0.5"
        >
          <span
            class="absolute inset-y-0 end-0 bg-(--color-loss)/10"
            :style="{ width: `${row.depthPercent}%` }"
          />
          <span class="relative text-(--color-loss)">{{ formatPrice(row.price, 8) }}</span>
          <span class="relative text-end">{{ formatNumber(row.amount, 5) }}</span>
          <span class="relative text-end text-muted">{{ formatNumber(row.total, 5) }}</span>
        </div>
        <div
          v-if="ticker"
          class="px-2 py-1.5 text-base font-semibold"
          :class="isUp ? 'text-(--color-profit)' : 'text-(--color-loss)'"
        >
          {{ formatPrice(ticker.lastPrice, 8) }}
        </div>
        <div
          v-for="row in bidRows"
          :key="`bid-${row.price}`"
          class="relative grid grid-cols-3 px-2 py-0.5"
        >
          <span
            class="absolute inset-y-0 end-0 bg-(--color-profit)/10"
            :style="{ width: `${row.depthPercent}%` }"
          />
          <span class="relative text-(--color-profit)">{{ formatPrice(row.price, 8) }}</span>
          <span class="relative text-end">{{ formatNumber(row.amount, 5) }}</span>
          <span class="relative text-end text-muted">{{ formatNumber(row.total, 5) }}</span>
        </div>
      </section>

      <p v-if="tickerError || bookError" class="text-xs text-(--color-loss)">
        {{ t('market.loadFailed') }}
      </p>
    </template>
  </div>
</template>
