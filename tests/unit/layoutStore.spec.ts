import { describe, it, expect, beforeEach } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate';
import { createApp } from 'vue';
import { TradeLayout, useLayoutStore } from '@/stores/layout';

const STORE_KEY = 'ftLayoutSettings';
// Trading layout as stored by the original FreqUI (before the merged trades panel).
const OLD_TRADING_LAYOUT = [
  { i: TradeLayout.multiPane, x: 0, y: 0, w: 3, h: 35 },
  { i: TradeLayout.chartView, x: 3, y: 0, w: 9, h: 14 },
  { i: TradeLayout.tradeDetail, x: 3, y: 19, w: 9, h: 6 },
  { i: TradeLayout.openTrades, x: 3, y: 14, w: 9, h: 5 },
  { i: TradeLayout.tradeHistory, x: 3, y: 25, w: 9, h: 10 },
];

function freshStore() {
  const pinia = createPinia();
  pinia.use(piniaPluginPersistedstate);
  createApp({}).use(pinia);
  setActivePinia(pinia);
  return useLayoutStore();
}

describe('layout store migration', () => {
  beforeEach(() => localStorage.clear());

  it('replaces a stored layout that has no version with the new default', () => {
    localStorage.setItem(
      STORE_KEY,
      JSON.stringify({ tradingLayout: OLD_TRADING_LAYOUT, layoutLocked: true }),
    );
    const store = freshStore();
    const openTrades = store.tradingLayout.find((l) => l.i === TradeLayout.openTrades);
    expect(openTrades?.h).toBe(13);
    expect(store.tradingLayout.find((l) => l.i === TradeLayout.tradeDetail)?.h).toBe(0);
    expect(store.tradingLayoutVersion).toBe(2);
  });

  it('keeps a layout already saved with the current version', () => {
    const custom = OLD_TRADING_LAYOUT.map((l) => ({
      ...l,
      h: l.i === TradeLayout.openTrades ? 20 : l.h,
    }));
    localStorage.setItem(
      STORE_KEY,
      JSON.stringify({ tradingLayout: custom, tradingLayoutVersion: 2 }),
    );
    const store = freshStore();
    expect(store.tradingLayout.find((l) => l.i === TradeLayout.openTrades)?.h).toBe(20);
  });
});
