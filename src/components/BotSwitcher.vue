<script setup lang="ts">
import type { BotMode } from '@/utils/botMode';
import { botModeOf } from '@/utils/botMode';

const botStore = useBotStore();
const { t } = useI18n();
const open = ref(false);

const MODE_STYLE: Record<BotMode, string> = {
  live: 'bg-(--color-loss) text-white',
  demo: 'bg-primary/15 text-primary',
  dryrun: 'bg-accented text-toned',
  backtest: 'bg-accented text-toned',
  unknown: 'bg-accented text-muted',
};

function modeOf(botId: string): BotMode {
  return botModeOf(botStore.botStores[botId]?.botState);
}

function isOnline(botId: string): boolean {
  return botStore.botStores[botId]?.isBotOnline ?? false;
}

const autoRefreshAll = computed({
  get: () => botStore.globalAutoRefresh,
  set: (value: boolean) => botStore.setGlobalAutoRefresh(value),
});

function autoRefreshOf(botId: string): boolean {
  return botStore.botStores[botId]?.autoRefresh ?? false;
}

function setAutoRefresh(botId: string, value: boolean) {
  botStore.botStores[botId]?.setAutoRefresh(value);
}

function selectBot(botId: string) {
  botStore.selectBot(botId);
  open.value = false;
}

const current = computed(() => botStore.selectedBotObj);
</script>

<template>
  <UPopover v-if="current" v-model:open="open" :content="{ align: 'end', sideOffset: 6 }">
    <button
      type="button"
      class="flex items-center gap-2 h-9 ps-3 pe-2 rounded-lg border border-default bg-elevated hover:bg-accented transition-colors"
      :aria-label="t('botSwitcher.label')"
    >
      <span
        class="size-2 rounded-full shrink-0"
        :class="isOnline(current.botId) ? 'bg-(--color-profit)' : 'bg-(--color-loss)'"
      />
      <span class="text-sm font-medium text-highlighted max-w-40 truncate">
        {{ current.botName || current.botId }}
      </span>
      <span
        class="px-1.5 py-0.5 rounded text-[10px] font-semibold leading-none"
        :class="MODE_STYLE[modeOf(current.botId)]"
      >
        {{ t(`botSwitcher.mode.${modeOf(current.botId)}`) }}
      </span>
      <UIcon name="i-mdi-chevron-down" class="size-4 text-muted" />
    </button>

    <template #content>
      <div class="w-80 p-2 flex flex-col gap-1">
        <p class="px-2 pt-1 pb-2 text-xs text-muted">{{ t('botSwitcher.title') }}</p>
        <div
          v-for="bot in botStore.availableBotsSorted"
          :key="bot.botId"
          class="flex items-center gap-2 rounded-lg px-2 py-2 transition-colors"
          :class="bot.botId === current.botId ? 'bg-elevated' : 'hover:bg-elevated/60'"
        >
          <button
            type="button"
            class="flex items-center gap-2 grow min-w-0 text-start"
            @click="selectBot(bot.botId)"
          >
            <span
              class="size-2 rounded-full shrink-0"
              :class="isOnline(bot.botId) ? 'bg-(--color-profit)' : 'bg-(--color-loss)'"
              :title="isOnline(bot.botId) ? t('botSwitcher.online') : t('botSwitcher.offline')"
            />
            <span class="text-sm truncate">{{ bot.botName || bot.botId }}</span>
            <span
              class="px-1.5 py-0.5 rounded text-[10px] font-semibold leading-none shrink-0"
              :class="MODE_STYLE[modeOf(bot.botId)]"
            >
              {{ t(`botSwitcher.mode.${modeOf(bot.botId)}`) }}
            </span>
          </button>
          <USwitch
            size="sm"
            :model-value="autoRefreshOf(bot.botId)"
            :aria-label="t('botSwitcher.autoRefreshBot', { bot: bot.botName || bot.botId })"
            :title="t('botSwitcher.autoRefreshBot', { bot: bot.botName || bot.botId })"
            @update:model-value="setAutoRefresh(bot.botId, $event)"
          />
        </div>

        <USeparator class="my-1" />
        <div class="flex items-center justify-between gap-2 px-2 py-1">
          <USwitch v-model="autoRefreshAll" size="sm" :label="t('botSwitcher.autoRefreshAll')" />
          <UButton
            size="sm"
            color="neutral"
            variant="outline"
            icon="i-mdi-refresh"
            :label="t('botSwitcher.refreshNow')"
            @click="botStore.allRefreshFull"
          />
        </div>
        <UButton
          size="sm"
          color="neutral"
          variant="ghost"
          icon="i-mdi-plus"
          :label="t('botSwitcher.addBot')"
          class="justify-start"
          to="/login"
          @click="open = false"
        />
      </div>
    </template>
  </UPopover>
</template>
