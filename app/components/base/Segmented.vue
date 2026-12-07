<script setup lang="ts" generic="T extends string | number | boolean">
interface Option {
  value: T
  label: string
}

const props = withDefaults(defineProps<{
  options: Option[]
  label: string
  /** sm = 28px (settings, view toggle), md = 30px (matches header buttons). */
  size?: 'sm' | 'md'
}>(), {
  size: 'sm',
})

const model = defineModel<T>({ required: true })

const activeIndex = computed(() => Math.max(props.options.findIndex(o => o.value === model.value), 0))
</script>

<template>
  <div
    class="segmented"
    :class="`segmented-${size}`"
    role="radiogroup"
    :aria-label="label"
    :style="{ '--active-index': activeIndex, '--count': options.length }"
  >
    <button
      v-for="o in options"
      :key="String(o.value)"
      type="button"
      role="radio"
      :aria-checked="o.value === model"
      :class="{ active: o.value === model }"
      @click="model = o.value"
    >
      <slot :option="o">{{ o.label }}</slot>
    </button>
  </div>
</template>

<style scoped>
.segmented {
  display: flex;
  align-items: stretch;
  height: 28px;
  padding: 3px;
  position: relative;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-bg);
}

/* Sliding indicator driven by --active-index / --count */
.segmented-md { height: 30px; }

/* The gap around the highlight is a transparent border, not an offset: border
   widths snap to whole device pixels, so it stays even at any display scale. */
.segmented::before {
  content: '';
  position: absolute;
  inset: 0 auto 0 0;
  width: calc((100% - 6px) / var(--count) + 6px);
  border: 3px solid transparent;
  background: var(--color-active-bg) padding-box;
  border-radius: calc(var(--radius-md) + 1px);
  transform: translateX(calc(var(--active-index) * (100% - 6px)));
  transition: transform var(--motion-panel-enter);
  pointer-events: none;
}

.segmented button {
  flex: 1;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  min-width: 56px;
  padding: 0 var(--space-3);
  border: none;
  border-radius: calc(var(--radius-md) - 2px);
  background: transparent;
  color: var(--color-text-muted);
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  white-space: nowrap;
  cursor: pointer;
  transition: color var(--motion-interactive);
}

.segmented button:hover { color: var(--color-text); }
.segmented button.active { color: var(--color-active-text); }

.segmented button:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: 1px;
}
</style>
