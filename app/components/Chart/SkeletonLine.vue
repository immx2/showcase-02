<script setup lang="ts">
// Mirror ChartLine's constants so heights stay in sync
const CTX_GAP = 10
const CTX_H   = 28
const CTX_BOT = 20
const MARGIN_TOP    = 18
const MARGIN_BOTTOM = 32

// height = focus chart height prop (same value passed to ChartLine)
// showMinimap = true when ChartLine has fullData (adds CTX_GAP+CTX_H+CTX_BOT = 58px to SVG)
const props = withDefaults(defineProps<{
  height?: number
  showMinimap?: boolean
  showLegend?: boolean
}>(), { height: 240, showMinimap: false, showLegend: true })

// Total SVG height (matches ChartLine's totalSvgHeight)
const svgHeight = computed(() =>
  props.showMinimap
    ? props.height + CTX_GAP + CTX_H + CTX_BOT
    : props.height,
)

// Grid lines only span the focus inner height (same as ChartLine's focusHeight)
const focusInnerHeight = computed(() =>
  props.height - MARGIN_TOP - MARGIN_BOTTOM,
)
</script>

<template>
  <div class="skeleton-line">
    <!-- Top bar: mirrors .chart-top-bar (22px + --space-3 margin-bottom) -->
    <div class="skel-top-bar">
      <div v-if="showLegend" class="skel-legend">
        <div class="skel skel-legend-item" />
        <div class="skel skel-legend-item skel-legend-item-2" />
      </div>
    </div>

    <!-- SVG area: exact height match to ChartLine's totalSvgHeight -->
    <div class="skel-svg-area" :style="{ height: `${svgHeight}px` }">
      <!-- Focus grid: edge to edge, with y-label stubs resting on the lines -->
      <div
        class="skel-grid"
        :style="{ marginTop: `${MARGIN_TOP}px`, height: `${focusInnerHeight}px` }"
      >
        <div v-for="i in 5" :key="i" class="skel skel-grid-line">
          <div v-if="i < 5" class="skel skel-tick" />
        </div>
      </div>

      <div class="skel-inset">
        <!-- X-axis label stubs (margin.bottom area) -->
        <div class="skel-x-axis" :style="{ height: `${MARGIN_BOTTOM}px` }">
          <div class="skel skel-x-label" />
          <div class="skel skel-x-label skel-x-wide" />
          <div class="skel skel-x-label" />
          <div class="skel skel-x-label skel-x-wide" />
          <div class="skel skel-x-label" />
        </div>

        <!-- Context/minimap (CTX_GAP + CTX_H + CTX_BOT) -->
        <template v-if="showMinimap">
          <div class="skel-ctx-bar" :style="{ marginTop: `${CTX_GAP}px`, height: `${CTX_H}px` }">
            <div class="skel skel-ctx-inner" />
          </div>
          <div class="skel-x-axis" :style="{ height: `${CTX_BOT}px` }">
            <div class="skel skel-x-label" />
            <div class="skel skel-x-label skel-x-wide" />
            <div class="skel skel-x-label" />
            <div class="skel skel-x-label skel-x-wide" />
            <div class="skel skel-x-label" />
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.skeleton-line {
  display: flex;
  flex-direction: column;
  width: 100%;
}

/* ── Shared pulse ─────────────────────────────────────────── */

.skel {
  border-radius: var(--radius-sm);
  background: var(--color-surface-2);
  animation: pulse var(--motion-pulse-ui);
}

/* ── Top bar (mirrors .chart-top-bar: 22px + --space-3 margin) */

.skel-top-bar {
  height: 22px;
  margin-bottom: var(--space-3);
  display: flex;
  align-items: center;
}

.skel-legend {
  display: flex;
  gap: var(--space-3);
}

.skel-legend-item { width: 48px; height: 8px; }
.skel-legend-item-2 { width: 36px; animation-delay: 0.15s; }

/* ── SVG area (bleeds like ChartLine's .plot) ─────────────── */

.skel-svg-area {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  margin: 0 calc(-1 * var(--space-5));
}

/* X-axis and minimap stay inside the card padding */
.skel-inset {
  display: flex;
  flex-direction: column;
  padding: 0 var(--space-5);
}

/* ── Grid ─────────────────────────────────────────────────── */

.skel-grid {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  flex-shrink: 0;
}

.skel-grid-line {
  position: relative;
  width: 100%;
  height: 1px;
}

.skel-tick {
  position: absolute;
  left: var(--space-5);
  bottom: 5px;
  width: 28px;
  height: 8px;
}

/* ── X-axis ───────────────────────────────────────────────── */

.skel-x-axis {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
}

.skel-x-label  { width: 28px; height: 8px; animation-delay: 0.12s; }
.skel-x-wide   { width: 38px; animation-delay: 0.20s; }

/* ── Context/minimap bar ──────────────────────────────────── */

.skel-ctx-bar {
  flex-shrink: 0;
  display: flex;
  align-items: stretch;
}

.skel-ctx-inner {
  flex: 1;
  border-radius: var(--radius-sm);
  animation-delay: 0.06s;
}

</style>
