<script setup lang="ts">
const props = withDefaults(defineProps<{ symbol: string; size?: number }>(), { size: 20 });

const ICON_DIR = '/node_modules/@web3icons/core/dist/svgs/tokens/background';
// One lazy chunk per icon: the browser only downloads icons for coins that are on screen.
const iconModules = import.meta.glob<string>(
  '/node_modules/@web3icons/core/dist/svgs/tokens/background/*.svg.js',
  { import: 'default' },
);

const src = ref<string>();

watch(
  () => props.symbol,
  async (symbol) => {
    src.value = undefined;
    const loader = iconModules[`${ICON_DIR}/${symbol.toUpperCase()}.svg.js`];
    if (!loader) return;
    try {
      const svg = await loader();
      // The symbol may have changed while the icon was loading.
      if (props.symbol === symbol) {
        src.value = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      }
    } catch (error) {
      // A missing chunk only costs the icon; the initial-letter badge stays visible.
      console.warn(`Coin icon for ${symbol} failed to load`, error);
    }
  },
  { immediate: true },
);
</script>

<template>
  <img
    v-if="src"
    :src="src"
    :width="size"
    :height="size"
    alt=""
    class="shrink-0 rounded-full"
    loading="lazy"
  />
  <span
    v-else
    class="shrink-0 inline-flex items-center justify-center rounded-full bg-accented text-toned font-semibold"
    :style="{ width: `${size}px`, height: `${size}px`, fontSize: `${Math.round(size * 0.5)}px` }"
    aria-hidden="true"
  >
    {{ symbol.charAt(0).toUpperCase() }}
  </span>
</template>
