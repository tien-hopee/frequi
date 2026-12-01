const STORE_UI_COLORS = 'ftUIColorSettings';

export enum ColorPreferences {
  GREEN_UP = 'greenUp',
  RED_UP = 'redUp',
}

const COLOR_GREEN = '#0ECB81';
const COLOR_RED = '#F6465D';
const COLOR_PROFIT = '#0ECB81';
const COLOR_LOSS = '#F6465D';
// Darker tones keep profit/loss text readable on light backgrounds (>= 4.5:1 on #FAFAFA).
const COLOR_PROFIT_LIGHT = '#007A50';
const COLOR_LOSS_LIGHT = '#C7243F';

export const useColorStore = defineStore(
  'colorStore',
  () => {
    const colorPreference = ref(ColorPreferences.GREEN_UP);
    const colorUp = ref(COLOR_GREEN);
    const colorDown = ref(COLOR_RED);
    const settingsStore = useSettingsStore();
    const colorProfit = computed(() =>
      settingsStore.isDarkTheme ? COLOR_PROFIT : COLOR_PROFIT_LIGHT,
    );
    const colorLoss = computed(() => (settingsStore.isDarkTheme ? COLOR_LOSS : COLOR_LOSS_LIGHT));

    const cssVars = computed(() => {
      return {
        '--color-profit': colorProfit.value,
        '--color-loss': colorLoss.value,
      };
    });

    function updateProfitLossColor() {
      const [nextColorUp, nextColorDown] =
        colorPreference.value === ColorPreferences.GREEN_UP
          ? [COLOR_GREEN, COLOR_RED]
          : [COLOR_RED, COLOR_GREEN];
      colorUp.value = nextColorUp;
      colorDown.value = nextColorDown;
    }

    return {
      colorPreference,
      colorUp,
      colorDown,
      colorProfit,
      colorLoss,
      cssVars,
      updateProfitLossColor,
    };
  },
  {
    persist: {
      key: STORE_UI_COLORS,
      pick: ['colorPreference'],
    },
  },
);

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useColorStore, import.meta.hot));
}
