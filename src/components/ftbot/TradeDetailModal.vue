<script setup lang="ts">
import type { MultiForceExitPayload } from '@/types';
import { tradeFees } from '@/utils/tradeFees';

const botStore = useBotStore();
const settingsStore = useSettingsStore();
const { t } = useI18n();
const { confirm } = useConfirmBox();
const { forceExitDialog } = useForceTrade();

const trade = computed(() =>
  botStore.activeBot.detailTradeId ? botStore.activeBot.tradeDetail : undefined,
);

const open = computed({
  get: () => !!trade.value,
  set: (value: boolean) => {
    if (!value) botStore.activeBot.setDetailTrade(null);
  },
});

const fees = computed(() => (trade.value ? tradeFees(trade.value) : undefined));
const quote = computed(() => trade.value?.quote_currency ?? botStore.activeBot.stakeCurrency);
const decimals = computed(() => botStore.activeBot.stakeCurrencyDecimals);
const profitIsUp = computed(() => (trade.value?.profit_ratio ?? 0) >= 0);

function money(value: number): string {
  return formatPriceCurrency(value, quote.value, decimals.value + 2);
}

async function closeWholeTrade() {
  const tr = trade.value;
  if (!tr) return;
  if (
    settingsStore.confirmDialog &&
    !(await confirm({
      title: t('tradeModal.closeConfirmTitle'),
      description: t('tradeModal.closeConfirmIrreversible'),
      message: t('tradeModal.closeConfirmMessage', { id: tr.trade_id, pair: tr.pair }),
      confirmText: t('tradeModal.closeTrade'),
    }))
  ) {
    return;
  }
  const payload: MultiForceExitPayload = {
    tradeid: String(tr.trade_id),
    botId: tr.botId,
    ordertype: 'market',
  };
  try {
    await botStore.forceSellMulti(payload);
  } catch (error) {
    console.error('Force exit failed', error);
  }
}

function closePartial() {
  if (!trade.value) return;
  forceExitDialog({ trade: trade.value, stakeCurrencyDecimals: decimals.value });
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="trade ? t('tradeModal.title', { id: trade.trade_id, pair: trade.pair }) : ''"
    :ui="{ content: 'sm:max-w-5xl' }"
  >
    <template #body>
      <div v-if="trade && fees" class="flex flex-col gap-4">
        <div class="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl bg-elevated px-4 py-3">
          <div class="flex items-center gap-2">
            <CoinIcon :symbol="splitTradePair(trade.pair).baseCurrency" :size="28" />
            <span class="text-lg font-semibold text-highlighted">{{ trade.pair }}</span>
            <UBadge
              :label="trade.is_open ? t('tradeModal.statusOpen') : t('tradeModal.statusClosed')"
              :color="trade.is_open ? 'primary' : 'neutral'"
              variant="subtle"
            />
          </div>
          <div class="flex flex-col">
            <span class="text-xs text-muted">{{ t('tradeModal.profit') }}</span>
            <span
              class="text-xl font-semibold"
              :class="profitIsUp ? 'text-(--color-profit)' : 'text-(--color-loss)'"
            >
              {{ formatPercent(trade.profit_ratio, 2) }}
              <span class="text-sm">({{ money(trade.profit_abs ?? 0) }})</span>
            </span>
          </div>
        </div>

        <section :aria-label="t('tradeModal.fees')">
          <h4 class="text-sm font-semibold mb-2">{{ t('tradeModal.fees') }}</h4>
          <dl class="grid grid-cols-3 gap-2">
            <div class="rounded-lg border border-default px-3 py-2">
              <dt class="text-xs text-muted">
                {{ t('tradeModal.openFee') }} ({{ formatPercent(trade.fee_open, 2) }})
              </dt>
              <dd class="font-medium">{{ money(fees.open) }}</dd>
              <dd
                v-if="trade.fee_open_currency && trade.fee_open_currency !== quote"
                class="text-xs text-muted"
              >
                {{ t('tradeModal.chargedIn', { asset: trade.fee_open_currency }) }}
              </dd>
            </div>
            <div class="rounded-lg border border-default px-3 py-2">
              <dt class="text-xs text-muted">
                {{ t('tradeModal.closeFee') }} ({{
                  formatPercent(trade.fee_close ?? trade.fee_open, 2)
                }})
              </dt>
              <dd class="font-medium">{{ money(fees.close) }}</dd>
              <dd v-if="fees.closeIsEstimate" class="text-xs text-muted">
                {{ t('tradeModal.estimated') }}
              </dd>
            </div>
            <div class="rounded-lg border border-default px-3 py-2">
              <dt class="text-xs text-muted">{{ t('tradeModal.totalFees') }}</dt>
              <dd class="font-medium">{{ money(fees.total) }}</dd>
            </div>
          </dl>
        </section>

        <TradeDetail :trade="trade" :stake-currency="botStore.activeBot.stakeCurrency" />
      </div>
    </template>

    <template v-if="trade?.is_open" #footer>
      <div class="flex w-full flex-wrap items-center justify-end gap-2">
        <UButton
          color="neutral"
          variant="soft"
          icon="i-mdi-close-box-outline"
          :label="t('tradeModal.closePartial')"
          @click="closePartial"
        />
        <UButton
          color="error"
          variant="solid"
          class="text-white"
          icon="i-mdi-close-box-multiple"
          :label="t('tradeModal.closeTrade')"
          @click="closeWholeTrade"
        />
      </div>
    </template>
  </UModal>
</template>
