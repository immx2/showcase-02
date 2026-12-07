<script setup lang="ts">
defineProps<{
  title: string
  description?: string
  /** Let content spill into the card padding (the card itself still clips). */
  bleed?: boolean
}>()
</script>

<template>
  <BaseCard class="chart-card">
    <div class="chart-card-inner">
      <div class="chart-card-header">
        <h3 class="chart-card-title">{{ title }}</h3>
        <span v-if="description" class="chart-card-desc">{{ description }}</span>
      </div>
      <div class="chart-card-body" :class="{ bleed }">
        <slot />
      </div>
    </div>
  </BaseCard>
</template>

<style scoped>
/* Same treatment as KPI cards: soft tint from the top, accent edge on hover */
.chart-card {
  position: relative;
  flex-shrink: 0; /* overflow: hidden lets flex parents (page content) shrink the card otherwise */
  overflow: hidden;
  background-image: linear-gradient(
    to bottom,
    color-mix(in oklch, var(--color-accent) 5%, transparent),
    transparent 40%
  );
  transition: border-color var(--motion-interactive);
}

/* oklab, not oklch: avoids hue interpolation through unrelated colors */
.chart-card:hover {
  border-color: color-mix(in oklab, var(--color-accent) 40%, var(--color-border));
}

.chart-card-inner {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  flex: 1;
  min-height: 0;
}

.chart-card-header {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.chart-card-title {
  font-family: var(--font-display);
  font-size: var(--text-base);
  font-weight: 600;
  letter-spacing: -0.01em;
}

.chart-card-desc {
  font-size: var(--text-xs);
  color: var(--color-text-muted);
  font-family: var(--font-mono);
}

.chart-card-body {
  flex: 1;
  min-height: 0;

  /* Window for tilted/zoomed charts; the margin keeps hover outlines uncut */
  overflow: clip;
  overflow-clip-margin: 6px;
}

.chart-card-body.bleed { overflow: visible; }
</style>
