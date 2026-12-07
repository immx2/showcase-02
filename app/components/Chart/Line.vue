<script setup lang="ts">
import * as d3 from 'd3'
import ChartLineTooltipContent from './LineTooltipContent.vue'

interface DataPoint {
  date: string
  value: number
}

interface SeriesMeta {
  label: string
  color: string
}

const props = withDefaults(defineProps<{
  data: DataPoint[]
  data2?: DataPoint[]
  fullData?: DataPoint[]    // full dataset for context/brush minimap
  fullData2?: DataPoint[]
  color?: string
  color2?: string
  seriesMeta?: [SeriesMeta, SeriesMeta]
  formatValue?: (v: number) => string
  formatTooltip?: (v: number) => string
  height?: number
  /** When true, animate the lines drawing in on first render. */
  animate?: boolean
}>(), {
  data2: undefined,
  fullData: undefined,
  fullData2: undefined,
  seriesMeta: undefined,
  color: 'var(--chart-1)',
  color2: 'var(--chart-2)',
  height: 260,
  formatValue: (v: number) => `${v.toFixed(1)}%`,
  formatTooltip: undefined,
  animate: false,
})

const emit = defineEmits<{
  'update:brushRange': [range: [Date, Date] | null]
}>()

const containerRef  = ref<HTMLElement>()
const xAxisRef      = ref<SVGGElement>()
const yAxisRef      = ref<SVGGElement>()
const gridRef       = ref<SVGGElement>()
const ctxXAxisRef   = ref<SVGGElement>()
const brushGroupRef = ref<SVGGElement>()
// Refs to focus-chart path elements so we can update them imperatively during
// brush drag without going through Vue's reactivity system at all.
const linePathEl      = ref<SVGPathElement>()
const areaPathEl      = ref<SVGPathElement>()
const line2PathEl     = ref<SVGPathElement>()
const area2PathEl     = ref<SVGPathElement>()
const animClipRectEl  = ref<SVGRectElement>()

const { width: cw } = useElementSize(containerRef)
const uid         = useId()
const gradientId  = computed(() => `line-grad-${uid}`)
const gradient2Id = computed(() => `line-grad2-${uid}`)
const clipId      = computed(() => `line-clip-${uid}`)
const animClipId  = computed(() => `line-anim-clip-${uid}`)

// Context chart constants
const CTX_H   = 28 // context inner height
const CTX_GAP = 10 // gap between focus x-axis and context chart
const CTX_BOT = 20 // space for context x-axis

// The plot bleeds to the card edges; labels and the minimap are inset by this much
const CARD_PAD_X = 20 // mirrors BaseCard horizontal padding (--space-5)
const X_TICK_EDGE = 28 // x ticks closer than this to an edge would be clipped

const hasContext = computed(() => !!props.fullData?.length)

const margin = { top: 18, bottom: 32 } // top fits the highest y label
const innerWidth  = computed(() => cw.value)
const ctxWidth    = computed(() => Math.max(cw.value - CARD_PAD_X * 2, 0))
const focusHeight = computed(() => props.height - margin.top - margin.bottom)

// Context group y-origin (inside same SVG)
const ctxOriginY = computed(() =>
  margin.top + focusHeight.value + margin.bottom + CTX_GAP,
)

// Total SVG height
const totalSvgHeight = computed(() =>
  hasContext.value
    ? props.height + CTX_GAP + CTX_H + CTX_BOT
    : props.height,
)

// ── Parsed data ──────────────────────────────────────────────────────────────

const parsed = computed(() =>
  props.data.map(d => ({ date: new Date(d.date), value: d.value })),
)

const parsed2 = computed(() =>
  props.data2?.map(d => ({ date: new Date(d.date), value: d.value })) ?? [],
)

const fullParsed = computed(() =>
  props.fullData?.map(d => ({ date: new Date(d.date), value: d.value })) ?? parsed.value,
)

const fullParsed2 = computed(() =>
  props.fullData2?.map(d => ({ date: new Date(d.date), value: d.value })) ?? parsed2.value,
)

// When a brush range is active, show the full dataset in the focus chart so
// dragging left past the period boundary reveals real data instead of blank space.
const focusParsed  = computed(() => brushRange.value ? fullParsed.value  : parsed.value)
const focusParsed2 = computed(() => brushRange.value ? fullParsed2.value : parsed2.value)

// ── Brush state ──────────────────────────────────────────────────────────────

const brushRange = ref<[Date, Date] | null>(null)
// Non-reactive mirror updated every drag tick; brushRange is only set on 'end'.
let liveRange: [Date, Date] | null = null

function clearBrush() {
  liveRange = null
  brushRange.value = null
  emit('update:brushRange', null)
  if (brushGroupRef.value && brushInstance) {
    d3.select(brushGroupRef.value).call(brushInstance.move, [periodX1.value, periodX2.value] as [number, number])
  }
}

// ── Focus scales (use brushRange domain when active) ─────────────────────────

const focusXScale = computed(() => {
  const domain = brushRange.value
    ?? (d3.extent(parsed.value, d => d.date) as [Date, Date])
  return d3.scaleTime().domain(domain).range([0, innerWidth.value])
})

const focusYScale = computed(() => {
  const allValues = [
    ...focusParsed.value.map(d => d.value),
    ...focusParsed2.value.map(d => d.value),
  ]
  return d3.scaleLinear()
    .domain([0, (d3.max(allValues) ?? 100) * 1.08])
    .range([focusHeight.value, 0])
    .nice()
})

// ── Context scales (always full dataset) ─────────────────────────────────────

const ctxXScale = computed(() =>
  d3.scaleTime()
    .domain(d3.extent(fullParsed.value, d => d.date) as [Date, Date])
    .range([0, ctxWidth.value]),
)

const ctxYScale = computed(() => {
  const allValues = [
    ...fullParsed.value.map(d => d.value),
    ...fullParsed2.value.map(d => d.value),
  ]
  return d3.scaleLinear()
    .domain([0, (d3.max(allValues) ?? 100) * 1.1])
    .range([CTX_H, 0])
    .nice()
})

// ── Path builders ─────────────────────────────────────────────────────────────

type Pt = { date: Date; value: number }

function buildLine(series: Pt[], xs: d3.ScaleTime<number, number>, ys: d3.ScaleLinear<number, number>, _h: number) {
  return d3.line<Pt>().x(d => xs(d.date)).y(d => ys(d.value)).curve(d3.curveMonotoneX)(series) ?? ''
}

function buildArea(series: Pt[], xs: d3.ScaleTime<number, number>, ys: d3.ScaleLinear<number, number>, h: number) {
  return d3.area<Pt>().x(d => xs(d.date)).y0(h).y1(d => ys(d.value)).curve(d3.curveMonotoneX)(series) ?? ''
}

const linePath  = computed(() => buildLine(focusParsed.value,  focusXScale.value, focusYScale.value, focusHeight.value))
const areaPath  = computed(() => buildArea(focusParsed.value,  focusXScale.value, focusYScale.value, focusHeight.value))
const line2Path = computed(() => focusParsed2.value.length ? buildLine(focusParsed2.value, focusXScale.value, focusYScale.value, focusHeight.value) : '')
const area2Path = computed(() => focusParsed2.value.length ? buildArea(focusParsed2.value, focusXScale.value, focusYScale.value, focusHeight.value) : '')

const ctxLinePath  = computed(() => buildLine(fullParsed.value,  ctxXScale.value, ctxYScale.value, CTX_H))
const ctxLine2Path = computed(() => fullParsed2.value.length ? buildLine(fullParsed2.value, ctxXScale.value, ctxYScale.value, CTX_H) : '')

// Highlight rect within context showing current period
const periodX1 = computed(() => {
  const first = parsed.value[0]
  return first ? ctxXScale.value(first.date) : 0
})
const periodX2 = computed(() => {
  const last = parsed.value[parsed.value.length - 1]
  return last ? ctxXScale.value(last.date) : ctxWidth.value
})

// Stable fingerprints so we do not watch D3 scale identities (new object every tick).
function maxValueInSeries(pts: Pt[]): number {
  let m = 0
  for (const p of pts) {
    if (p.value > m) m = p.value
  }
  return m
}

const focusAxisFingerprint = computed(() => {
  const p = focusParsed.value
  const p2 = focusParsed2.value
  const br = brushRange.value
  return [
    innerWidth.value,
    p.length,
    p[0]?.date ?? '',
    p[p.length - 1]?.date ?? '',
    Math.max(maxValueInSeries(p), maxValueInSeries(p2)),
    br ? `${+br[0]},${+br[1]}` : '',
  ].join('|')
})

const ctxBrushFingerprint = computed(() => {
  const fp = fullParsed.value
  const fp2 = fullParsed2.value
  return [
    innerWidth.value,
    fp.length,
    fp[0]?.date ?? '',
    fp[fp.length - 1]?.date ?? '',
    Math.max(maxValueInSeries(fp), maxValueInSeries(fp2)),
    // Include period extent so initBrush re-runs when period changes
    periodX1.value.toFixed(1),
    periodX2.value.toFixed(1),
  ].join('|')
})

let chartRaf = 0
let chartNeedsBrush = false
let brushRaf = 0
let brushInstance: d3.BrushBehavior<unknown> | null = null
function scheduleChartUpdate(needsBrush: boolean) {
  if (needsBrush) chartNeedsBrush = true
  if (chartRaf) return
  chartRaf = requestAnimationFrame(() => {
    chartRaf = 0
    renderAxes()
    if (chartNeedsBrush && hasContext.value) initBrush()
    chartNeedsBrush = false
  })
}

// ── Brush init ────────────────────────────────────────────────────────────────

// Smallest allowed brush window (px). Prevents a collapsed/zero-width selection,
// which would give the focus chart a degenerate x domain and blank it.
const MIN_BRUSH_PX = 24

function clampSelection([x0, x1]: [number, number]): [number, number] {
  const w = ctxWidth.value
  if (x1 - x0 >= MIN_BRUSH_PX) return [x0, x1]
  const start = Math.min(Math.max(x0, 0), Math.max(w - MIN_BRUSH_PX, 0))
  return [start, start + MIN_BRUSH_PX]
}

function initBrush() {
  if (!brushGroupRef.value || !hasContext.value || ctxWidth.value <= 0) return

  brushInstance = d3.brushX<unknown>()
    .extent([[0, 0], [ctxWidth.value, CTX_H]])
    .on('brush', (event: d3.D3BrushEvent<unknown>) => {
      // Ignore programmatic moves (sourceEvent is null)
      if (!event.sourceEvent || !event.selection) return
      if (brushRaf) return
      // Capture selection coords at event time (they change on the next move)
      const sel = clampSelection(event.selection as [number, number])
      brushRaf = requestAnimationFrame(() => {
        brushRaf = 0
        liveRange = [ctxXScale.value.invert(sel[0]), ctxXScale.value.invert(sel[1])]
        // Imperative D3 update — no reactive state touched, no Vue re-render.
        applyPaths(liveRange)
      })
    })
    .on('end', (event: d3.D3BrushEvent<unknown>) => {
      // Ignore programmatic moves
      if (!event.sourceEvent) return
      if (!event.selection) {
        if (brushRaf) { cancelAnimationFrame(brushRaf); brushRaf = 0 }
        liveRange = null
        brushRange.value = null
        emit('update:brushRange', null)
        return
      }
      const raw = event.selection as [number, number]
      const [x0, x1] = clampSelection(raw)
      // Snap the handles back if the drag collapsed the window (programmatic move, ignored by handlers).
      if (x0 !== raw[0] || x1 !== raw[1]) {
        d3.select(brushGroupRef.value!).call(brushInstance!.move, [x0, x1])
      }
      const range: [Date, Date] = [ctxXScale.value.invert(x0), ctxXScale.value.invert(x1)]
      liveRange = range
      // One reactive update on release — Vue re-renders once to sync committed state.
      brushRange.value = range
      emit('update:brushRange', range)
    })

  const g = d3.select(brushGroupRef.value)
  g.call(brushInstance)

  // Style the brush — colors/opacity handled by CSS :deep() rules below
  g.select<SVGRectElement>('.selection').attr('rx', 2)
  g.selectAll<SVGRectElement, unknown>('.handle').attr('rx', 2)

  // Set initial position (programmatic — won't trigger brushRange update)
  // Restore existing selection if any, otherwise default to the current period extent
  const defaultSel: [number, number] = brushRange.value
    ? [ctxXScale.value(brushRange.value[0]), ctxXScale.value(brushRange.value[1])]
    : [periodX1.value, periodX2.value]
  g.call(brushInstance.move, defaultSel)
}

// ── Imperative path update (used during live brush drag) ──────────────────────

function applyPaths(range: [Date, Date] | null) {
  if (!linePathEl.value || !areaPathEl.value || innerWidth.value <= 0) return

  const fp  = range ? fullParsed.value  : parsed.value
  const fp2 = range ? fullParsed2.value : parsed2.value
  const domain = range ?? (d3.extent(fp, d => d.date) as [Date, Date])
  const xs = d3.scaleTime().domain(domain).range([0, innerWidth.value])
  const allVals = [...fp.map(d => d.value), ...fp2.map(d => d.value)]
  const ys = d3.scaleLinear()
    .domain([0, (d3.max(allVals) ?? 100) * 1.08])
    .range([focusHeight.value, 0])
    .nice()

  linePathEl.value.setAttribute('d', buildLine(fp, xs, ys, focusHeight.value))
  areaPathEl.value.setAttribute('d', buildArea(fp, xs, ys, focusHeight.value))
  if (fp2.length && line2PathEl.value && area2PathEl.value) {
    line2PathEl.value.setAttribute('d', buildLine(fp2, xs, ys, focusHeight.value))
    area2PathEl.value.setAttribute('d', buildArea(fp2, xs, ys, focusHeight.value))
  }
  // The x-axis is cheap (text only) so it follows the drag. The y-axis and its grid
  // lines only re-render when the domain changes.
  // The watcher calls renderAxes() once on 'end' to settle everything.
  renderXAxis(xs)
  if (ys.domain()[1] !== renderedYMax) renderYAxis(ys)
}

// ── Axes ──────────────────────────────────────────────────────────────────────

let renderedYMax = NaN

function renderXAxis(scale: d3.ScaleTime<number, number>) {
  if (!xAxisRef.value) return
  const ticks = scale.ticks(innerWidth.value > 500 ? 6 : 3).filter((d) => {
    const x = scale(d)
    return x >= X_TICK_EDGE && x <= innerWidth.value - X_TICK_EDGE
  })
  d3.select(xAxisRef.value)
    .call(
      d3.axisBottom(scale)
        .tickValues(ticks)
        .tickFormat(d => d3.timeFormat('%b %d')(d as Date))
        .tickSize(0)
        .tickPadding(10),
    )
    .call(g => g.select('.domain').remove())
}

// Labels sit inside the plot, just above their grid line. Grid and labels are
// separate groups so the grid paints under the series and the text over it.
function renderYAxis(scale: d3.ScaleLinear<number, number>) {
  if (!yAxisRef.value || !gridRef.value) return
  renderedYMax = scale.domain()[1]!
  const ticks = scale.ticks(5)

  d3.select(gridRef.value)
    .selectAll<SVGLineElement, number>('line')
    .data(ticks)
    .join('line')
    .attr('x2', innerWidth.value)
    .attr('y1', d => scale(d))
    .attr('y2', d => scale(d))

  d3.select(yAxisRef.value)
    .selectAll<SVGTextElement, number>('text')
    .data(ticks.filter(d => d > 0))
    .join('text')
    .attr('x', CARD_PAD_X)
    .attr('y', d => scale(d) - 5)
    .text(d => props.formatValue(d))
}

function renderAxes() {
  if (!xAxisRef.value || !yAxisRef.value || innerWidth.value <= 0) return

  renderXAxis(focusXScale.value)
  renderYAxis(focusYScale.value)

  if (ctxXAxisRef.value && hasContext.value) {
    d3.select(ctxXAxisRef.value)
      .call(
        d3.axisBottom(ctxXScale.value)
          .ticks(4)
          .tickFormat(d => d3.timeFormat('%b %d')(d as Date))
          .tickSize(0)
          .tickPadding(6),
      )
      .call(g => g.select('.domain').remove())
  }
}

onMounted(() => {
  renderAxes()
  initBrush()
  if (innerWidth.value > 0) {
    prevSnap = {
      len: focusParsed.value.length,
      width: innerWidth.value,
      s1: toXY(focusParsed.value),
      s2: toXY(focusParsed2.value),
    }
  }
})

watch(focusAxisFingerprint, () => scheduleChartUpdate(false))
watch(ctxBrushFingerprint, () => scheduleChartUpdate(true))

onUnmounted(() => {
  if (chartRaf)  { cancelAnimationFrame(chartRaf);  chartRaf  = 0 }
  if (brushRaf)  { cancelAnimationFrame(brushRaf);  brushRaf  = 0 }
  if (animRaf)   { cancelAnimationFrame(animRaf);   animRaf   = 0 }
  interruptMorph(linePathEl.value, areaPathEl.value, line2PathEl.value, area2PathEl.value)
})

// ── Line draw-in animation ─────────────────────────────────────────────────────
// Uses an animated SVG clipPath rect (width 0 → innerWidth) rather than
// strokeDashoffset, so stroke-dasharray on the dashed memory line is untouched.
// The clip rect starts at width="0" in the template, preventing any flash.

const hasAnimated  = ref(false)
const areasVisible = ref(false)
let   animRaf      = 0

watch(innerWidth, (w) => {
  if (!props.animate || w <= 0) return
  if (hasAnimated.value) {
    animClipRectEl.value?.setAttribute('width', String(w))
    return
  }
  hasAnimated.value = true

  const { duration, easing } = getMotion('--motion-chart-draw')
  const start                = performance.now()

  function frame(now: number) {
    const t = Math.min((now - start) / duration, 1)
    animClipRectEl.value?.setAttribute('width', String(w * easing(t)))
    if (t < 1) {
      animRaf = requestAnimationFrame(frame)
    }
    else {
      animRaf = 0
      // Widen to innerWidth in case it changed during animation
      animClipRectEl.value?.setAttribute('width', String(innerWidth.value))
    }
  }

  nextTick(() => {
    animRaf = requestAnimationFrame(frame)
    areasVisible.value = true
  })
}, { immediate: true })

// ── Period morph ───────────────────────────────────────────────────────────────
// When the series length changes (7D/30D/90D), tween the old pixel-space curve
// into the new one (see utils/morph.ts). Live ticks keep the same length, so
// they never trigger a morph.

interface Snapshot { len: number; width: number; s1: XY[]; s2: XY[] }
let prevSnap: Snapshot | null = null

function toXY(series: Pt[]): XY[] {
  const xs = focusXScale.value
  const ys = focusYScale.value
  return series.map((d): XY => [xs(d.date), ys(d.value)])
}

function morphPaths(from: Snapshot, to: Snapshot) {
  const w = innerWidth.value
  const area = morphArea(focusHeight.value)
  morphPath(linePathEl.value, from.s1, to.s1, w, morphLine, linePath.value)
  morphPath(areaPathEl.value, from.s1, to.s1, w, area, areaPath.value)
  morphPath(line2PathEl.value, from.s2, to.s2, w, morphLine, line2Path.value)
  morphPath(area2PathEl.value, from.s2, to.s2, w, area, area2Path.value)
}

watch([linePath, line2Path], () => {
  if (innerWidth.value <= 0) return
  const snap: Snapshot = {
    len: focusParsed.value.length,
    width: innerWidth.value,
    s1: toXY(focusParsed.value),
    s2: toXY(focusParsed2.value),
  }
  const prev = prevSnap
  prevSnap = snap
  interruptMorph(linePathEl.value, areaPathEl.value, line2PathEl.value, area2PathEl.value)
  if (!prev || prev.len === snap.len || prev.width !== snap.width || brushRange.value || !linePathEl.value) return
  morphPaths(prev, snap)
}, { flush: 'post' })

// ── Tooltip ───────────────────────────────────────────────────────────────────

const bisectDate = d3.bisector<Pt, Date>(d => d.date).left
const { show: showTip, hide: hideTip } = useTooltip()

// Null when no hover; non-null drives the SVG crosshair circles.
const crosshair = ref<{ x: number; y: number; y2: number } | null>(null)

function onMouseMove(e: MouseEvent) {
  const rect = (e.currentTarget as SVGRectElement).getBoundingClientRect()
  const mx   = e.clientX - rect.left
  const date = focusXScale.value.invert(mx)
  const fp   = focusParsed.value
  const fp2  = focusParsed2.value
  const idx  = Math.min(bisectDate(fp, date), fp.length - 1)
  const d    = fp[idx]
  if (!d) return

  const sx  = focusXScale.value(d.date)
  const sy  = focusYScale.value(d.value)
  const fmt = props.formatTooltip ?? props.formatValue
  crosshair.value = { x: sx, y: sy, y2: fp2[idx] ? focusYScale.value(fp2[idx].value) : 0 }
  showTip({
    is: ChartLineTooltipContent,
    props: {
      date: d3.timeFormat('%b %d, %Y')(d.date),
      value: fmt(d.value),
      color: props.color,
      value2: fp2[idx] ? fmt(fp2[idx].value) : undefined,
      color2: props.color2,
    },
  }, rect.left + sx, rect.top + sy - 26)
}

function onMouseLeave() { crosshair.value = null; hideTip() }
</script>

<template>
  <div class="line-chart-wrap">
    <!-- Legend + brush reset -->
    <div class="chart-top-bar">
      <div v-if="seriesMeta" class="legend">
        <span v-for="(s, i) in seriesMeta" :key="s.label" class="legend-item">
          <span class="legend-swatch" :style="{ background: i === 0 ? color : color2 }" :class="i === 1 ? 'dashed' : ''" />
          {{ s.label }}
        </span>
      </div>
      <div v-else class="legend" />

      <Transition name="chart-reset">
        <button v-if="brushRange" class="reset-btn" @click="clearBrush">
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
            <path d="M1 1l8 8M9 1L1 9" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
          </svg>
          Reset zoom
        </button>
      </Transition>
    </div>

    <div ref="containerRef" class="plot">
      <svg :width="cw" :height="totalSvgHeight">
        <defs>
          <clipPath :id="clipId">
            <rect :width="innerWidth" :height="focusHeight" />
          </clipPath>
          <clipPath v-if="animate" :id="animClipId">
            <!-- width starts at 0; animated imperatively by the draw-in RAF loop -->
            <rect ref="animClipRectEl" width="0" :height="focusHeight" />
          </clipPath>
          <linearGradient :id="gradientId" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" :stop-color="color" stop-opacity="0.18" />
            <stop offset="100%" :stop-color="color" stop-opacity="0.01" />
          </linearGradient>
          <linearGradient v-if="data2" :id="gradient2Id" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" :stop-color="color2" stop-opacity="0.12" />
            <stop offset="100%" :stop-color="color2" stop-opacity="0.01" />
          </linearGradient>
        </defs>

        <!-- ── Focus chart ── -->
        <g :transform="`translate(0,${margin.top})`">
          <g ref="gridRef" class="grid" />
          <g ref="xAxisRef" class="axis" :transform="`translate(0,${focusHeight})`" />

          <g :clip-path="`url(#${clipId})`">
            <!-- Areas fade in separately so their opacity transition is independent -->
            <path
              ref="areaPathEl"
              :d="areaPath"
              :fill="`url(#${gradientId})`"
              class="area-path"
              :style="animate ? { opacity: areasVisible ? undefined : '0' } : undefined"
            />
            <template v-if="data2 && data2.length">
              <path
                ref="area2PathEl"
                :d="area2Path"
                :fill="`url(#${gradient2Id})`"
                class="area-path"
                :style="animate ? { opacity: areasVisible ? undefined : '0' } : undefined"
              />
            </template>

            <!-- Lines revealed by the animated clip rect; stroke-dasharray untouched -->
            <g :clip-path="animate ? `url(#${animClipId})` : undefined">
              <path ref="linePathEl" :d="linePath" fill="none" :stroke="color" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" class="line-path" />
              <path
                v-if="data2 && data2.length"
                ref="line2PathEl"
                :d="line2Path"
                fill="none"
                :stroke="color2"
                stroke-width="2"
                stroke-linejoin="round"
                stroke-dasharray="4 3"
                class="line-path"
              />
            </g>
          </g>

          <g ref="yAxisRef" class="axis y-labels" />

          <!-- Crosshair: guide line + haloed dots -->
          <line
            v-if="crosshair"
            :x1="crosshair.x"
            :x2="crosshair.x"
            y1="0"
            :y2="focusHeight"
            class="crosshair-line"
          />
          <circle v-if="crosshair" :cx="crosshair.x" :cy="crosshair.y" r="8" :fill="color" class="crosshair-halo" />
          <circle
            v-if="crosshair"
            :cx="crosshair.x"
            :cy="crosshair.y"
            r="3.5"
            :fill="color"
            stroke="var(--color-surface)"
            stroke-width="2"
          />
          <template v-if="crosshair && crosshair.y2">
            <circle :cx="crosshair.x" :cy="crosshair.y2" r="8" :fill="color2" class="crosshair-halo" />
            <circle
              :cx="crosshair.x"
              :cy="crosshair.y2"
              r="3.5"
              :fill="color2"
              stroke="var(--color-surface)"
              stroke-width="2"
            />
          </template>

          <rect
            :width="innerWidth"
            :height="focusHeight"
            fill="transparent"
            @mousemove="onMouseMove"
            @mouseleave="onMouseLeave"
          />
        </g>

        <!-- ── Context chart (minimap + brush) ── -->
        <g
          v-if="hasContext"
          :transform="`translate(${CARD_PAD_X},${ctxOriginY})`"
        >
          <!-- Context line(s) -->
          <path :d="ctxLinePath" fill="none" :stroke="color" stroke-width="1" opacity="0.5" />
          <path v-if="fullData2?.length" :d="ctxLine2Path" fill="none" :stroke="color2" stroke-width="1" opacity="0.4" />

          <!-- Context x-axis -->
          <g ref="ctxXAxisRef" class="axis ctx-axis" :transform="`translate(0,${CTX_H})`" />

          <!-- Brush overlay -->
          <g ref="brushGroupRef" class="brush-group" />
        </g>
      </svg>
    </div>
  </div>
</template>

<style scoped>
.line-chart-wrap {
  position: relative;
  width: 100%;
}

.line-chart-wrap svg {
  display: block;
}

/* Cancel the card padding so the plot runs edge to edge */
.plot {
  margin: 0 calc(-1 * var(--space-5));
}

.line-chart-wrap :deep(.grid line) {
  stroke: var(--color-text-muted);
  stroke-opacity: 0.22;
  stroke-dasharray: 2 4;
}

/* Surface-colored outline keeps labels legible where a series crosses them */
.y-labels {
  pointer-events: none;
}

.line-chart-wrap :deep(.y-labels text) {
  paint-order: stroke;
  stroke: var(--color-surface);
  stroke-width: 3px;
  stroke-linejoin: round;
}

.line-chart-wrap :deep(.axis text) {
  fill: var(--color-brush);
  font-size: var(--text-xs);
  font-family: var(--font-mono);
}

.line-chart-wrap :deep(.ctx-axis text) {
  font-size: 10px;
}

.line-path  { vector-effect: non-scaling-stroke; }

.crosshair-line {
  stroke: var(--color-border);
  stroke-dasharray: 3 3;
  pointer-events: none;
}

.crosshair-halo {
  opacity: 0.2;
  pointer-events: none;
}
.area-path  { transition: opacity var(--motion-chart-area); }

/* Top bar: legend + reset button */
.chart-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--space-3);
  min-height: 22px;
}

/* Legend */
.legend {
  display: flex;
  gap: var(--space-2);
  flex-wrap: wrap;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: 2px 10px 2px 8px;
  border: 1px solid var(--color-border-subtle);
  border-radius: 99px;
  background: var(--color-surface-2);
  font-size: var(--text-xs);
  color: var(--color-brush);
  font-family: var(--font-mono);
}

.legend-swatch {
  width: 18px;
  height: 2px;
  border-radius: 1px;
  flex-shrink: 0;
}

.legend-swatch.dashed {
  background: none !important;
  border-top: 2px dashed var(--chart-2);
  height: 0;
  padding-top: 1px;
}

/* Reset zoom button — mirrors the brush selection (accent tint + outline) */
.reset-btn {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  height: 22px;
  padding: 0 var(--space-3);
  border: 1px solid color-mix(in oklch, var(--color-accent) 55%, transparent);
  border-radius: var(--radius-sm);
  background: color-mix(in oklch, var(--color-accent) 14%, transparent);
  color: var(--color-accent);
  font-family: var(--font-mono);
  font-size: 11px;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background var(--motion-interactive),
    border-color var(--motion-interactive),
    color var(--motion-interactive);
}

.reset-btn:hover {
  background: color-mix(in oklch, var(--color-accent) 22%, transparent);
  border-color: color-mix(in oklch, var(--color-accent) 85%, transparent);
}

.reset-btn:active {
  background: color-mix(in oklch, var(--color-accent) 30%, transparent);
}

.reset-btn:focus-visible {
  outline: 1px solid var(--color-accent);
  outline-offset: 2px;
}

/* Brush styling overrides (deep because D3 generates these) */
.line-chart-wrap :deep(.brush-group .overlay) {
  fill: var(--color-surface-2);
  fill-opacity: 0.6;
  rx: var(--radius-sm);
  cursor: crosshair;
}

.line-chart-wrap :deep(.brush-group .selection) {
  fill: var(--color-accent);
  fill-opacity: 0.14;
  stroke: var(--color-accent);
  stroke-opacity: 0.55;
  stroke-width: 1;
  rx: var(--radius-sm);
  cursor: grab;
  transition: fill-opacity var(--motion-interactive), stroke-opacity var(--motion-interactive);
}

.line-chart-wrap :deep(.brush-group:hover .selection) {
  fill-opacity: 0.2;
  stroke-opacity: 0.85;
}

.line-chart-wrap :deep(.brush-group .handle) {
  fill: var(--color-accent);
  fill-opacity: 0.85;
  stroke: var(--color-surface);
  stroke-width: 1;
  rx: 2px;
  transition: fill-opacity var(--motion-interactive);
}

.line-chart-wrap :deep(.brush-group .handle:hover) {
  fill-opacity: 1;
}
</style>
