<script setup lang="ts">
import * as d3 from 'd3'
import ChartBarTooltipContent from './BarTooltipContent.vue'

interface BarDatum {
  label: string
  value: number
  color: string
}

interface BarGroupValue {
  key: string
  value: number
  color: string
}

interface BarGroup {
  label: string
  values: BarGroupValue[]
}

const props = withDefaults(defineProps<{
  data?: BarDatum[]
  groups?: BarGroup[]
  formatValue?: (v: number) => string
  height?: number
  /** Fixed top of the grouped value scale; defaults to headroom above the data. */
  max?: number
}>(), {
  data: undefined,
  groups: undefined,
  height: 260,
  max: undefined,
  formatValue: (v: number) => `${v}%`,
})

const containerRef = ref<HTMLElement>()
const xAxisRef = ref<SVGGElement>()
const { width: cw } = useElementSize(containerRef)

// The plot bleeds to the card edges: grid lines span it, bars stay inset
const CARD_PAD_X = 20 // mirrors BaseCard horizontal padding (--space-5)
const margin = { top: 24, right: CARD_PAD_X, bottom: 32, left: 56 } // left clears the value labels
const innerWidth = computed(() => Math.max(cw.value - margin.left - margin.right, 0))
const innerHeight = computed(() => props.height - margin.top - margin.bottom)

const isGrouped = computed(() => !!props.groups?.length)

// ── Single-series ───────────────────────────────────────────────────────────

const xScale = computed(() =>
  d3.scaleBand()
    .domain((props.data ?? []).map(d => d.label))
    .range([0, innerWidth.value])
    .padding(0.35),
)

const yScaleSingle = computed(() =>
  d3.scaleLinear()
    .domain([0, (d3.max(props.data ?? [], d => d.value) ?? 0) * 1.15])
    .range([innerHeight.value, 0])
    .nice(),
)

const bars = computed(() =>
  (props.data ?? []).map(d => ({
    ...d,
    x: xScale.value(d.label) ?? 0,
    y: yScaleSingle.value(d.value),
    w: xScale.value.bandwidth(),
    h: innerHeight.value - yScaleSingle.value(d.value),
  })),
)

// ── Grouped mode ────────────────────────────────────────────────────────────

const x0Scale = computed(() =>
  d3.scaleBand()
    .domain((props.groups ?? []).map(g => g.label))
    .range([0, innerWidth.value])
    .padding(0.22),
)

const x1Scale = computed(() => {
  const keys = props.groups?.[0]?.values.map(v => v.key) ?? []
  return d3.scaleBand()
    .domain(keys)
    .range([0, x0Scale.value.bandwidth()])
    .padding(0.06)
})

const yScaleGrouped = computed(() => {
  const allValues = (props.groups ?? []).flatMap(g => g.values.map(v => v.value))
  return d3.scaleLinear()
    .domain([0, props.max ?? (d3.max(allValues) ?? 0) * 1.15])
    .range([innerHeight.value, 0])
    .nice()
})

const groupedBars = computed(() =>
  (props.groups ?? []).map(group => ({
    label: group.label,
    gx: x0Scale.value(group.label) ?? 0,
    bars: group.values.map(v => ({
      ...v,
      bx: x1Scale.value(v.key) ?? 0,
      bw: x1Scale.value.bandwidth(),
      by: yScaleGrouped.value(v.value),
      bh: innerHeight.value - yScaleGrouped.value(v.value),
    })),
  })),
)

// Hovering a legend item spotlights that series in the bars
const activeKey = ref<string | null>(null)

const legend = computed(() =>
  props.groups?.[0]?.values.map(v => ({ key: v.key, color: v.color })) ?? [],
)

// ── Gradient fills (one per distinct bar color) ─────────────────────────────

const uid = useId()
const gradientColors = computed(() => {
  const all = isGrouped.value
    ? (props.groups ?? []).flatMap(g => g.values.map(v => v.color))
    : (props.data ?? []).map(d => d.color)
  return [...new Set(all)]
})
const fillFor = (color: string) => `url(#bar-grad-${uid}-${gradientColors.value.indexOf(color)})`

// Dotted guide lines behind the bars
const gridTicks = computed(() => {
  const ys = isGrouped.value ? yScaleGrouped.value : yScaleSingle.value
  return ys.ticks(4).filter(t => t > 0).map(value => ({ value, y: ys(value) }))
})

// ── Axis ────────────────────────────────────────────────────────────────────

function renderAxis() {
  if (!xAxisRef.value) return
  const scale = isGrouped.value ? x0Scale.value : xScale.value
  d3.select(xAxisRef.value)
    .call(d3.axisBottom(scale).tickSize(0).tickPadding(10))
    .call(g => g.select('.domain').remove())
}

const appeared = ref(false)
onMounted(() => {
  requestAnimationFrame(() => { appeared.value = true })
  renderAxis()
})

watch([xScale, x0Scale, isGrouped], renderAxis)

// ── Tooltip ─────────────────────────────────────────────────────────────────

const { show: showTip, hide: hideTip } = useTooltip()

function onBarEnter(x: number, y: number, label: string, value: number, key?: string, color?: string) {
  const rect = containerRef.value?.getBoundingClientRect()
  if (!rect) return
  showTip({
    is: ChartBarTooltipContent,
    props: {
      label,
      subLabel: key,
      value: props.formatValue(value),
      color: color ?? '',
    },
  }, rect.left + x + margin.left, rect.top + y + margin.top - 8)
}

function onBarLeave() {
  hideTip()
}
</script>

<template>
  <div class="bar-chart-wrap">
    <div v-if="isGrouped && legend.length" class="legend" role="group" aria-label="Series">
      <span
        v-for="item in legend"
        :key="item.key"
        class="legend-item"
        :class="{ active: activeKey === item.key }"
        @mouseenter="activeKey = item.key"
        @mouseleave="activeKey = null"
      >
        <span class="legend-dot" :style="{ background: item.color }" />
        {{ item.key }}
      </span>
    </div>

    <!-- Window for the tilted/zoomed pose -->
    <div ref="containerRef" class="plot">
      <div class="tilt" :style="{ '--chart-h': `${props.height}px` }">
      <svg :width="cw" :height="props.height" :viewBox="`0 0 ${cw} ${props.height}`">
        <defs>
          <linearGradient
            v-for="(c, i) in gradientColors"
            :id="`bar-grad-${uid}-${i}`"
            :key="c"
            x1="0" y1="0" x2="0" y2="1"
          >
            <stop offset="0%" :stop-color="c" />
            <stop offset="100%" :stop-color="c" stop-opacity="0.55" />
          </linearGradient>
        </defs>
        <g :transform="`translate(${margin.left},${margin.top})`">
          <g class="guides">
            <template v-for="tick in gridTicks" :key="tick.value">
              <line
                :x1="-margin.left"
                :x2="innerWidth + margin.right"
                :y1="tick.y"
                :y2="tick.y"
                class="grid-line"
              />
              <text :x="CARD_PAD_X - margin.left" :y="tick.y - 5" class="value-label">
                {{ formatValue(tick.value) }}
              </text>
            </template>
          </g>
          <g ref="xAxisRef" class="axis" :transform="`translate(0,${innerHeight})`" />

          <!-- Single-series bars -->
          <template v-if="!isGrouped">
            <g v-for="bar in bars" :key="bar.label">
              <rect
                :x="bar.x"
                :y="appeared ? bar.y : innerHeight"
                :width="bar.w"
                :height="appeared ? bar.h : 0"
                :fill="fillFor(bar.color)"
                rx="4"
                class="bar-rect"
                @mouseenter="onBarEnter(bar.x + bar.w / 2, bar.y, bar.label, bar.value, undefined, bar.color)"
                @mouseleave="onBarLeave"
              />
              <text
                :x="bar.x + bar.w / 2"
                :y="(appeared ? bar.y : innerHeight) - 6"
                text-anchor="middle"
                class="bar-label"
              >
                {{ formatValue(bar.value) }}
              </text>
            </g>
          </template>

          <!-- Grouped bars -->
          <template v-else>
            <g
              v-for="group in groupedBars"
              :key="group.label"
              :transform="`translate(${group.gx}, 0)`"
            >
              <rect
                v-for="bar in group.bars"
                :key="bar.key"
                :x="bar.bx"
                :y="appeared ? bar.by : innerHeight"
                :width="bar.bw"
                :height="appeared ? bar.bh : 0"
                :fill="fillFor(bar.color)"
                rx="3"
                class="bar-rect"
                :class="{ dim: activeKey !== null && bar.key !== activeKey }"
                @mouseenter="onBarEnter(group.gx + bar.bx + bar.bw / 2, bar.by, group.label, bar.value, bar.key, bar.color)"
                @mouseleave="onBarLeave"
              />
            </g>
          </template>
        </g>
      </svg>
      </div>
    </div>
  </div>
</template>

<style scoped>
.bar-chart-wrap {
  position: relative;
  width: 100%;
}

.bar-chart-wrap svg {
  max-width: 100%;
  display: block;
}

/* Cancel the card padding so the plot runs edge to edge */
.plot {
  margin: 0 calc(-1 * var(--space-5));
  overflow: clip;
}

.guides {
  opacity: var(--chart-guides);
  pointer-events: none;
  transition: opacity var(--motion-chart-focus);
}

.bar-chart-wrap:hover .guides {
  opacity: 1;
}

.value-label {
  fill: var(--color-brush);
  font-size: var(--text-xs);
  font-family: var(--font-mono);
}

/* Resting pose: zoomed + angled; hovering the chart brings it flat into view.
   The zoom is applied to the svg's *size* (viewBox scales the vectors), not via
   transform: scale(), because a 3D-transformed layer is rasterized at its
   natural size and a transform scale would then upsample it into blur.
   The tilt sits on an inner element so hover is tracked on the stable wrapper. */
.tilt {
  display: flow-root; /* contain the svg's negative top margin so layout height stays put */
  height: var(--chart-h);
  transform: var(--chart-tilt);
  transform-origin: 50% 70%;
  transition: transform var(--motion-chart-focus);
}

.tilt svg {
  width: calc(100% * var(--chart-zoom));
  max-width: none;
  height: auto;
  margin: calc((1 - var(--chart-zoom)) * var(--chart-h) / 2) 0 0 calc((1 - var(--chart-zoom)) * 50%);
  transition:
    width var(--motion-chart-focus),
    margin var(--motion-chart-focus);
}

.bar-chart-wrap:hover .tilt {
  transform: none;
}

.bar-chart-wrap:hover .tilt svg {
  width: 100%;
  margin: 0;
}

.bar-chart-wrap :deep(.axis text) {
  fill: var(--color-text-muted);
  font-size: var(--text-xs);
  font-family: var(--font-mono);
}

.bar-rect {
  transition: y var(--motion-chart-draw),
              height var(--motion-chart-draw),
              opacity var(--motion-interactive),
              filter var(--motion-interactive);
  cursor: pointer;
}

.bar-rect:hover {
  filter: brightness(1.2);
}

/* Spotlight the hovered bar */
.bar-chart-wrap:has(.bar-rect:hover) .bar-rect:not(:hover),
.bar-rect.dim {
  opacity: 0.35;
}

.grid-line {
  stroke: var(--color-text-muted);
  stroke-opacity: 0.22;
  stroke-dasharray: 2 4;
}

.bar-label {
  fill: var(--color-text-muted);
  font-size: var(--text-xs);
  font-family: var(--font-mono);
  transition: y var(--motion-chart-draw);
}

/* One grouped control instead of separate pills */
.legend {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-top: var(--space-2);
  padding: 2px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-lg);
  background: var(--color-surface-2);
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 2px 8px;
  border-radius: calc(var(--radius-lg) - 2px);
  font-size: var(--text-xs);
  font-family: var(--font-mono);
  color: var(--color-text-muted);
  cursor: default;
  transition: background var(--motion-interactive), color var(--motion-interactive);
}

.legend-item:hover,
.legend-item.active {
  background: var(--color-active-bg);
  color: var(--color-text);
}

.legend-dot {
  width: 8px;
  height: 8px;
  border-radius: 2px;
  flex-shrink: 0;
}

</style>
