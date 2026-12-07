<script setup lang="ts">
import * as d3 from 'd3'
import ChartDonutTooltipContent from './DonutTooltipContent.vue'
import type { TooltipContent } from '~/composables/useTooltip'

interface Segment {
  label: string
  value: number
  color: string
}

const props = withDefaults(defineProps<{
  data: Segment[]
  size?: number
  formatCenter?: (total: number) => string
}>(), {
  size: 220,
  formatCenter: (total: number) => total >= 1000 ? `${(total / 1000).toFixed(1)}k` : String(total),
})

const outerRadius = computed(() => props.size / 2)
const innerRadius = computed(() => outerRadius.value * 0.62)

const pieLayout = d3.pie<Segment>()
  .value(d => d.value)
  .sort(null)
  .padAngle(0.02)

const arcGen = computed(() =>
  d3.arc<d3.PieArcDatum<Segment>>()
    .innerRadius(innerRadius.value)
    .outerRadius(outerRadius.value)
    .cornerRadius(3),
)

const arcs = computed(() => pieLayout(props.data))

const total = computed(() =>
  props.data.reduce((sum, d) => sum + d.value, 0),
)

const pathRefs = ref<SVGPathElement[]>([])

// Resting "peek" pose: the zoomed donut is parked so its center sits on the
// card's bottom-left corner, leaving only the top-right quarter in view.
// Offsets are measured from layout (offsetLeft/Top ignore transforms).
const wrapRef = ref<HTMLElement>()
const boxRef = ref<HTMLElement>()
// The card body is the frame we park the donut in (the wrap only hugs its content).
const bodyRef = shallowRef<HTMLElement | null>(null)
const { width: bodyW, height: bodyH } = useElementSize(bodyRef)
const CARD_PAD_X = 20 // mirrors BaseCard padding (--space-5 / --space-4); the card body bleeds into it
const CARD_PAD_Y = 16
const PEEK_NUDGE_X = 50 // pull the parked donut a bit further into view (right / up)
const PEEK_NUDGE_Y = -45
const peekOffset = computed(() => {
  void bodyW.value
  void bodyH.value
  const box = boxRef.value
  const wrap = wrapRef.value
  const body = bodyRef.value
  if (!box || !wrap || !body) return { dx: 0, dy: 0 }
  const wrapRect = wrap.getBoundingClientRect()
  const bodyRect = body.getBoundingClientRect()
  const centerX = wrapRect.left - bodyRect.left + box.offsetLeft + props.size / 2
  const centerY = wrapRect.top - bodyRect.top + box.offsetTop + props.size / 2
  return {
    dx: -centerX - CARD_PAD_X + PEEK_NUDGE_X,
    dy: bodyRect.height - centerY + CARD_PAD_Y + PEEK_NUDGE_Y,
  }
})

// Shared hover state: arcs and legend rows highlight each other
const hovered = ref<number | null>(null)
const pct = (v: number) => (total.value ? `${Math.round((v / total.value) * 100)}%` : '0%')

const { show: showTip, hide: hideTip } = useTooltip()
let activeContent: TooltipContent | null = null

function onArcEnter(event: MouseEvent, seg: Segment, i: number) {
  hovered.value = i
  activeContent = { is: ChartDonutTooltipContent, props: { label: seg.label, value: seg.value, total: total.value, color: seg.color } }
  showTip(activeContent, event.clientX, event.clientY - 12)
}
function onArcMove(event: MouseEvent) {
  if (activeContent) showTip(activeContent, event.clientX, event.clientY - 12)
}
function onArcLeave() {
  hovered.value = null
  activeContent = null
  hideTip()
}

onMounted(() => {
  bodyRef.value = wrapRef.value?.closest<HTMLElement>('.chart-card-body') ?? null
})

onMounted(() => {
  const { duration, easing } = getMotion('--motion-chart-draw')
  const stagger = getMotionMs('--motion-chart-stagger')
  requestAnimationFrame(() => {
    pathRefs.value.forEach((pathEl, i) => {
      const arc = arcs.value[i]
      if (!arc || !pathEl) return
      const fn = arcGen.value
      d3.select(pathEl)
        .transition()
        .delay(i * stagger)
        .duration(duration)
        .ease(easing)
        .attrTween('d', () => {
          const interp = d3.interpolate(arc.startAngle, arc.endAngle)
          return (t: number) => fn({ ...arc, endAngle: interp(t) }) ?? ''
        })
        .styleTween('opacity', () => (t: number) => String(d3.interpolate(0, 1)(t)))
    })
  })
})
</script>

<template>
  <div ref="wrapRef" class="donut-wrap">
    <div
      ref="boxRef"
      class="donut-box"
      :style="{ '--size': `${size}px`, '--dx': `${peekOffset.dx}px`, '--dy': `${peekOffset.dy}px` }"
    >
    <svg :width="size" :height="size" :viewBox="`0 0 ${size} ${size}`" class="donut-svg">
      <g :transform="`translate(${outerRadius},${outerRadius})`">
        <path
          v-for="(arc, i) in arcs"
          :ref="(el) => { if (el) pathRefs[i] = el as SVGPathElement }"
          :key="i"
          :d="arcGen({ ...arc, endAngle: arc.startAngle }) ?? ''"
          :fill="arc.data.color"
          style="opacity: 0"
          class="arc-path"
          :class="{ dim: hovered !== null && hovered !== i }"
          @mouseenter="onArcEnter($event, arc.data, i)"
          @mousemove="onArcMove($event)"
          @mouseleave="onArcLeave"
        />
        <text text-anchor="middle" dy="-4" class="center-value">
          {{ formatCenter(total) }}
        </text>
        <text text-anchor="middle" dy="14" class="center-label">
          total
        </text>
      </g>
    </svg>
    </div>


    <ul class="legend">
      <li
        v-for="(seg, i) in data"
        :key="seg.label"
        class="legend-item"
        :class="{ active: hovered === i }"
        @mouseenter="hovered = i"
        @mouseleave="hovered = null"
      >
        <span class="legend-dot" :style="{ background: seg.color }" />
        <span class="legend-label">{{ seg.label }}</span>
        <span class="legend-value">{{ formatGib(seg.value) }}</span>
        <span class="legend-pct">{{ pct(seg.value) }}</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.donut-wrap {
  position: relative; /* offsetParent for the peek measurement */
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  gap: var(--space-6);
  flex-wrap: wrap;
  justify-content: center;
}

/* Resting pose: zoomed + angled; hovering the chart brings it flat into view.
   Zoom is applied to the svg's size (viewBox scales the vectors) rather than
   transform: scale(), which would upsample a rasterized 3D layer into blur. */
.donut-box {
  flex-shrink: 0;
  width: var(--size);
  height: var(--size);
  translate: calc(var(--dx, 0px) * var(--donut-peek)) calc(var(--dy, 0px) * var(--donut-peek));
  transform: var(--chart-tilt);
  transform-origin: 50% 60%;
  transition:
    transform var(--motion-chart-focus),
    translate var(--motion-chart-focus);
}

.donut-svg {
  display: block;
  width: calc(var(--size) * var(--donut-zoom));
  height: calc(var(--size) * var(--donut-zoom));
  margin: calc((1 - var(--donut-zoom)) * var(--size) / 2);
  transition:
    width var(--motion-chart-focus),
    height var(--motion-chart-focus),
    margin var(--motion-chart-focus);
}

.donut-wrap:hover .donut-box {
  transform: none;
  translate: 0 0;
}

.donut-wrap:hover .donut-svg {
  width: var(--size);
  height: var(--size);
  margin: 0;
}

.arc-path {
  cursor: pointer;
  transition: filter var(--motion-interactive);
}

.arc-path:hover {
  filter: brightness(1.2);
}

.arc-path.dim {
  filter: saturate(0.4) brightness(0.7);
}

.center-value {
  fill: var(--color-text);
  font-size: var(--text-xl);
  font-weight: 700;
  font-family: var(--font-mono);
}

.center-label {
  fill: var(--color-text-muted);
  font-size: var(--text-xs);
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  font-family: var(--font-sans);
}

.legend {
  position: relative; /* stays above the oversized donut */
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.legend-item {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-1) var(--space-3) var(--space-1) var(--space-2);
  border: 1px solid transparent;
  border-radius: var(--radius-lg);
  font-size: var(--text-sm);
  transition: background var(--motion-interactive), border-color var(--motion-interactive);
}

.legend-item.active {
  background: var(--color-surface-2);
  border-color: var(--color-border-subtle);
}

.legend-pct {
  min-width: 34px;
  text-align: right;
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  color: var(--color-text-muted);
}

.legend-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.legend-label {
  color: var(--color-text-muted);
  min-width: 90px;
}

.legend-value {
  min-width: 72px; /* fixed + right-aligned so the % column lines up across rows */
  text-align: right;
  font-family: var(--font-mono);
  font-size: var(--text-sm);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

</style>
