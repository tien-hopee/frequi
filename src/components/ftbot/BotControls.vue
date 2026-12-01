<script setup lang="ts">
import type { ForceExitPayload } from '@/types';

const botStore = useBotStore();
const { confirm } = useConfirmBox();

const { forceEntryDialog } = useForceTrade();

const isRunning = computed((): boolean => {
  return botStore.activeBot.botState?.state === 'running';
});

async function handleStopBot() {
  const result = await confirm({
    title: 'Stop Bot',
    message: 'Stop the bot loop from running?',
  });
  if (result) {
    botStore.activeBot.stopBot();
  }
}

async function handleStopBuy() {
  if (
    await confirm({
      title: 'Pause - Stop Entering',
      message:
        'Freqtrade will continue to handle open trades, but will not enter new trades or increase position sizes. \nReally stop entering?',
    })
  ) {
    botStore.activeBot.stopBuy();
  }
}

async function handleReloadConfig() {
  if (
    await confirm({
      title: 'Reload Config',
      message: 'Reload configuration (including strategy)?',
    })
  ) {
    botStore.activeBot.reloadConfig();
  }
}

async function handleForceExit() {
  if (
    await confirm({
      title: 'ForceExit all',
      message: 'Really forceexit ALL trades?',
    })
  ) {
    const payload: ForceExitPayload = {
      tradeid: 'all',
      // TODO: support ordertype (?)
    };
    botStore.activeBot.forceexit(payload);
  }
}

async function handleForceEntry() {
  await forceEntryDialog({
    pair: botStore.activeBot.selectedPair,
  });
}

const { t } = useI18n();

const NEUTRAL = 'text-toned bg-elevated hover:bg-accented enabled:hover:text-highlighted';
const actions = computed(() => {
  const bot = botStore.activeBot;
  const trading = bot.isTrading;
  return [
    {
      key: 'start',
      icon: 'i-mdi-play',
      label: t('botControls.start'),
      hint: t('botControls.startHint'),
      tone: NEUTRAL,
      disabled: !trading || isRunning.value,
      run: () => bot.startBot(),
    },
    {
      key: 'pause',
      icon: 'i-mdi-pause',
      label: t('botControls.pauseBuy'),
      hint: t('botControls.pauseBuyHint'),
      tone: NEUTRAL,
      disabled: !trading || !isRunning.value,
      run: handleStopBuy,
    },
    {
      key: 'stop',
      icon: 'i-mdi-stop',
      label: t('botControls.stop'),
      hint: t('botControls.stopHint'),
      tone: NEUTRAL,
      disabled: !trading || !isRunning.value,
      run: handleStopBot,
    },
    {
      key: 'reload',
      icon: 'i-mdi-reload',
      label: t('botControls.reload'),
      hint: t('botControls.reloadHint'),
      tone: NEUTRAL,
      disabled: !trading,
      run: handleReloadConfig,
    },
    {
      key: 'exit',
      icon: 'i-mdi-close-box-multiple',
      label: t('botControls.exitAll'),
      hint: t('botControls.exitAllHint'),
      tone: 'text-(--color-loss) bg-(--color-loss)/10 hover:bg-(--color-loss)/20',
      disabled: !trading,
      run: handleForceExit,
    },
    ...(bot.botState?.force_entry_enable
      ? [
          {
            key: 'enter',
            icon: 'i-mdi-plus-box-multiple-outline',
            label: t('botControls.forceEnter'),
            hint: t('botControls.forceEnterHint'),
            tone: 'text-primary bg-primary/10 hover:bg-primary/20',
            disabled: !trading || !isRunning.value,
            run: handleForceEntry,
          },
        ]
      : []),
  ];
});
</script>

<template>
  <div class="grid grid-cols-6 gap-1">
    <button
      v-for="action in actions"
      :key="action.key"
      type="button"
      class="flex flex-col items-center justify-center gap-1 rounded-lg py-2 text-xs font-medium transition-colors disabled:opacity-35 disabled:cursor-not-allowed"
      :class="action.tone"
      :disabled="action.disabled"
      :title="action.hint"
      :aria-label="action.hint"
      @click="action.run()"
    >
      <UIcon :name="action.icon" class="size-5" />
      <span class="leading-none">{{ action.label }}</span>
    </button>
  </div>
</template>
