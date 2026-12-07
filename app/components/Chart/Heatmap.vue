<script setup lang="ts">
import * as d3 from 'd3'
import ChartHeatmapTooltipContent from './HeatmapTooltipContent.vue'
import type { HeatmapCell } from '~/data/analytics'

const props = withDefaults(defineProps<{
  data: HeatmapCell[]
  height?: number
}>(), {
  height: 200,
})

const colorMode = useColorMode()
const isDark = computed(() => colorMode.value === 'dark')

const containerRef = ref<HTMLElement>()
const { width: cw } = useElementSize(containerRef)

const dayLabels    = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const dayLabelsShort = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

// Cells run to the card's right and bottom edges; day labels keep the left padding
const margin = { top: 20, right: 0, bottom: 0, left: 56 }
const width = computed(() => Math.max(Math.floor(cw.value) - margin.left - margin.right, 0))
const height = computed(() => props.height - margin.top - margin.bottom)

// One gap for both axes. Edges and gap are whole device pixels, so spacing stays
// even on scaled displays (d3.scaleBand pads each axis relative to its step).
const GAP = 2
const { pixelRatio } = useDevicePixelRatio()

function bands(count: number, size: number) {
  const dpr = pixelRatio.value
  const snap = (v: number) => Math.round(v * dpr) / dpr
  const gap = snap(GAP)
  return Array.from({ length: count }, (_, i) => {
    const start = snap(i * (size + gap) / count)
    return { start, size: Math.max(snap((i + 1) * (size + gap) / count) - gap - start, 0) }
  })
}

// Layout can start the chart partway through a device pixel; nudge the grid back
// onto the pixel grid so the rounded tiles keep sharp edges.
const { left, top, update: measure } = useElementBounding(containerRef)
const origin = computed(() => {
  const dpr = pixelRatio.value
  const nudge = (v: number) => Math.round(v * dpr) / dpr - v
  return { x: margin.left + nudge(left.value + margin.left), y: margin.top + nudge(top.value + margin.top) }
})

const columns = computed(() => bands(24, width.value))
const rows = computed(() => bands(7, height.value))

const maxCount = computed(() => d3.max(props.data, d => d.count) ?? 1)

// Gradient stops are mode-aware CSS tokens (--chart-heatmap-lo/mid/hi).
// isDark is referenced to trigger recompute on mode change.
const colorScale = computed(() => {
  void isDark.value
  const lo = resolveCssColor('--chart-heatmap-lo')
  const hi = resolveCssColor('--chart-heatmap-hi')
  return d3.scaleSequential()
    .domain([0, maxCount.value])
    .interpolator(d3.interpolateRgb(lo, hi))
})

const cells = computed(() =>
  props.data.map(d => ({
    ...d,
    x: columns.value[d.hour]!.start,
    y: rows.value[d.day]!.start,
    w: columns.value[d.hour]!.size,
    h: rows.value[d.day]!.size,
    fill: colorScale.value(d.count),
  })),
)

const hourLabels = computed(() =>
  [0, 3, 6, 9, 12, 15, 18, 21].map(h => ({
    hour: h,
    x: columns.value[h]!.start + columns.value[h]!.size / 2,
    label: h === 0 ? '12a' : h === 12 ? '12p' : h < 12 ? `${h}a` : `${h - 12}p`,
  })),
)

const { show: showTip, hide: hideTip } = useTooltip()

// Hovered cell: its row/column labels light up
const hovered = ref<{ day: number; hour: number } | null>(null)

// "Less → More" legend swatches sampled from the same scale as the cells
const legendSwatches = computed(() =>
  [0, 0.25, 0.5, 0.75, 1].map(t => colorScale.value(t * maxCount.value)),
)

function onCellEnter(cell: (typeof cells.value)[0]) {
  hovered.value = { day: cell.day, hour: cell.hour }
  const rect = containerRef.value?.getBoundingClientRect()
  if (!rect) return
  showTip({
    is: ChartHeatmapTooltipContent,
    props: {
      day: dayLabels[cell.day],
      time: `${cell.hour}:00`,
      value: `${cell.count} sessions`,
      color: cell.fill,
    },
  }, rect.left + cell.x + cell.w / 2 + margin.left, rect.top + cell.y + margin.top - 4)
}

function onCellLeave() {
  hovered.value = null
  hideTip()
}

const appeared = ref(false)
onMounted(() => {
  requestAnimationFrame(() => { appeared.value = true })
})
</script>

<template>
  <div class="heatmap-wrap">
    <div class="heat-legend" aria-hidden="true">
      <span>Less</span>
      <span v-for="(c, i) in legendSwatches" :key="i" class="swatch" :style="{ background: c }" />
      <span>More</span>
    </div>

    <div ref="containerRef" class="plot">
      <svg :width="Math.floor(cw)" :height="props.height" @transitionend="measure">
        <g :transform="`translate(${origin.x},${origin.y})`">
          <text
            v-for="(label, i) in dayLabelsShort"
            :key="label"
            :x="-10"
            :y="rows[i]!.start + rows[i]!.size / 2"
            text-anchor="end"
            dominant-baseline="central"
            class="day-label"
            :class="{ active: hovered?.day === i }"
          >
            {{ label }}
          </text>

          <text
            v-for="h in hourLabels"
            :key="h.hour"
            :x="h.x"
            :y="-8"
            text-anchor="middle"
            class="hour-label"
            :class="{ active: hovered && Math.floor(hovered.hour / 3) * 3 === h.hour }"
          >
            {{ h.label }}
          </text>

          <rect
            v-for="cell in cells"
            :key="`${cell.day}-${cell.hour}`"
            :x="cell.x"
            :y="cell.y"
            :width="cell.w"
            :height="cell.h"
            :fill="cell.fill"
            :opacity="appeared ? 1 : 0"
          :rx="2"
            class="heat-cell"
            :style="{ transitionDelay: `${(cell.day * 24 + cell.hour) * 2}ms` }"
            @mouseenter="onCellEnter(cell)"
            @mouseleave="onCellLeave"
          />
        </g>
      </svg>
    </div>
  </div>
</template>

<style scoped>
.heatmap-wrap {
  position: relative;
  width: 100%;
}

.heatmap-wrap svg {
  display: block;
}

/* Cancel the card padding on the sides and bottom */
.plot {
  margin: 0 calc(-1 * var(--space-5)) calc(-1 * var(--space-4));
}

.day-label,
.hour-label {
  fill: var(--color-text-muted);
  font-size: var(--text-xs);
  font-family: var(--font-mono);
}

.heat-cell {
  transition: opacity var(--motion-chart-draw);
  cursor: pointer;
}

.heat-cell:hover {
  stroke: var(--color-accent);
  stroke-width: 1.5;
}

.day-label.active,
.hour-label.active {
  fill: var(--color-text);
}

.day-label,
.hour-label {
  transition: fill var(--motion-interactive);
}

.heat-legend {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 3px;
  padding-bottom: var(--space-2);
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--color-text-muted);
}

.heat-legend .swatch {
  width: 12px;
  height: 12px;
  border-radius: 3px;
}

.heat-legend span:first-child { margin-right: var(--space-1); }
.heat-legend span:last-child  { margin-left: var(--space-1); }

</style>
