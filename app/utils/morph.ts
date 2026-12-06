import * as d3 from 'd3'

export type XY = [number, number]

const SAMPLES = 120

/** Shared curve generators so every morphing chart builds frames identically. */
export const morphLine = d3.line<XY>().x(p => p[0]).y(p => p[1]).curve(d3.curveMonotoneX)
export const morphArea = (baseline: number) =>
  d3.area<XY>().x(p => p[0]).y0(baseline).y1(p => p[1]).curve(d3.curveMonotoneX)

const bisectX = d3.bisector<XY, number>(p => p[0]).left

/** Linearly interpolated y at `x` along a polyline sorted by x. */
function sampleY(pts: XY[], x: number): number {
  const first = pts[0]!
  const last = pts[pts.length - 1]!
  if (x <= first[0]) return first[1]
  if (x >= last[0]) return last[1]
  const i = bisectX(pts, x)
  const a = pts[i - 1]!
  const b = pts[i]!
  const span = b[0] - a[0]
  return span === 0 ? b[1] : a[1] + (b[1] - a[1]) * ((x - a[0]) / span)
}

/**
 * Morph a path between two pixel-space polylines of any (differing) lengths.
 * Both are resampled at shared x positions, y-values are tweened with
 * d3.interpolateArray, and `gen` rebuilds the path each frame. On end the
 * exact `final` path is restored.
 */
export function morphPath(
  el: SVGPathElement | undefined,
  from: XY[],
  to: XY[],
  width: number,
  gen: (pts: XY[]) => string | null,
  final: string,
) {
  if (!el || !from.length || !to.length) return
  const { duration, easing } = getMotion('--motion-chart-morph')
  const xs = Array.from({ length: SAMPLES }, (_, i) => (i / (SAMPLES - 1)) * width)
  const lerp = d3.interpolateArray(
    xs.map(x => sampleY(from, x)),
    xs.map(x => sampleY(to, x)),
  ) as (t: number) => number[]

  d3.select(el)
    .transition()
    .duration(duration)
    .ease(easing)
    .attrTween('d', () => t => gen(lerp(t).map((y, i): XY => [xs[i]!, y])) ?? '')
    .on('end', () => el.setAttribute('d', final))
}

export function interruptMorph(...els: (SVGPathElement | undefined)[]) {
  for (const el of els) {
    if (el) d3.select(el).interrupt()
  }
}
