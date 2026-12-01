<script setup lang="ts">
const props = defineProps<{
  profitRatio?: number | null;
  profitAbs?: number;
  stakeCurrency: string;
  profitDesc?: string;
}>();
const isProfitable = computed<boolean | null>(() => {
  if (!isDefined(props.profitRatio) && !isDefined(props.profitAbs)) {
    return null;
  }
  return (
    (isDefined(props.profitRatio) && props.profitRatio > 0) ||
    (props.profitRatio === undefined && props.profitAbs !== undefined && props.profitAbs > 0)
  );
});

const profitString = computed((): string => {
  if (props.profitRatio !== undefined && props.profitAbs !== undefined) {
    return `(${formatPrice(props.profitAbs, 3)})`;
  } else if (props.profitAbs !== undefined) {
    if (props.stakeCurrency !== undefined) {
      return `${formatPriceCurrency(props.profitAbs, props.stakeCurrency, 3)}`;
    } else {
      return `${formatPrice(props.profitAbs, 3)}`;
    }
  }
  return '';
});
</script>

<template>
  <div
    class="flex justify-between items-center gap-1 ps-2 pe-2 py-0.5 rounded-md font-medium"
    :class="{
      'profit-pill-profit bg-(--color-profit)/12 text-(--color-profit)': isProfitable === true,
      'profit-pill bg-(--color-loss)/12 text-(--color-loss)': isProfitable === false,
      // State marker classes (profit-pill*, border-neutral-500) are kept for tests and custom CSS.
      'border-neutral-500 bg-accented text-toned': isProfitable === null,
    }"
    :title="profitDesc"
  >
    <ProfitSymbol :profit="profitRatio || profitAbs" />

    <div class="flex justify-center items-center grow">
      {{ profitRatio !== undefined ? formatPercent(profitRatio, 2) : '' }}
      <span
        v-if="profitString"
        class="ms-1"
        :class="profitRatio ? 'small' : ''"
        :title="stakeCurrency"
        >{{ profitString }}</span
      >
    </div>
  </div>
</template>
