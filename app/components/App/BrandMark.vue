<script setup lang="ts">
withDefaults(defineProps<{ size?: number }>(), { size: 26 })

// Per-instance id: a gradient inside a display:none copy (mobile header) won't paint
const fillId = useId()

// A circle cut into six slats — one per sled in the rack.
const SLATS = [
  { y: 0.8,  half: 5 },
  { y: 4.8,  half: 9.4 },
  { y: 8.8,  half: 11.1 },
  { y: 12.8, half: 11.1 },
  { y: 16.8, half: 9.4 },
  { y: 20.8, half: 5 },
]
</script>

<template>
  <svg class="brand-mark" :width="size" :height="size" viewBox="0 0 24 24" aria-hidden="true">
    <defs>
      <linearGradient :id="fillId" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
        <stop offset="0" class="stop-from" />
        <stop offset="1" class="stop-to" />
      </linearGradient>
    </defs>
    <rect
      v-for="s in SLATS"
      :key="s.y"
      :x="12 - s.half"
      :y="s.y"
      :width="s.half * 2"
      height="2.4"
      rx="1.2"
      :fill="`url(#${fillId})`"
    />
  </svg>
</template>

<style scoped>
.brand-mark { flex-shrink: 0; }
.stop-from { stop-color: color-mix(in oklch, var(--color-accent) 70%, var(--color-text)); }
.stop-to   { stop-color: color-mix(in oklch, var(--color-accent) 70%, var(--color-bg)); }
</style>
