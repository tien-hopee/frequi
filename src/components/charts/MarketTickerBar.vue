<script setup lang="ts">
import type { PriceDirection } from '@/composables/useBinanceKlines';
import type { MarketTicker } from '@/utils/binanceMarket';

const props = defineProps<{
  pair: string;
  lastPrice?: number;
  direction: PriceDirection;
  priceDecimals: number;
  ticker?: MarketTicker;
}>();

const { t } = useI18n();
const coin = computed(() => splitTradePair(props.pair));

// Before the first tick arrives, fall back to the 24h change for the colour.
const priceIsUp = computed(() =>
  props.direction === 'flat' ? (props.ticker?.changePercent ?? 0) >= 0 : props.direction === 'up',
);
const changeIsUp = computed(() => (props.ticker?.changePercent ?? 0) >= 0);

const stats = computed(() => {
  const tk = props.ticker;
  if (!tk) return [];
  return [
    { label: t('market.high24h'), value: tk.highPrice.toFixed(props.priceDecimals) },
    { label: t('market.low24h'), value: tk.lowPrice.toFixed(props.priceDecimals) },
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
</script>

<template>
  <div class="flex flex-wrap items-center gap-x-6 gap-y-2 px-3 py-2 border-b border-default">
    <div class="flex items-center gap-2">
      <CoinIcon :symbol="coin.baseCurrency" :size="28" />
      <span class="text-lg font-semibold text-highlighted"
        >{{ coin.baseCurrency
        }}<span class="text-muted font-normal">/{{ coin.quoteCurrency }}</span>
      </span>
    </div>

    <div class="flex items-baseline gap-3" aria-live="polite">
      <span
        class="text-3xl font-semibold leading-none transition-colors"
        :class="priceIsUp ? 'text-(--color-profit)' : 'text-(--color-loss)'"
      >
        {{ lastPrice !== undefined ? lastPrice.toFixed(priceDecimals) : '—' }}
      </span>
      <span
        v-if="ticker"
        class="text-base font-medium"
        :class="changeIsUp ? 'text-(--color-profit)' : 'text-(--color-loss)'"
      >
        {{ changeIsUp ? '+' : '' }}{{ formatPercent(ticker.changePercent / 100, 2) }}
      </span>
    </div>

    <dl class="flex flex-wrap gap-x-6 gap-y-1">
      <div v-for="stat in stats" :key="stat.label" class="flex flex-col">
        <dt class="text-xs text-muted">{{ stat.label }}</dt>
        <dd class="text-sm text-default">{{ stat.value }}</dd>
      </div>
    </dl>
  </div>
</template>
