import type { MotionSample } from "@/types/motion"

export interface SeriesPoint { time: number; value: number }
export interface AlignedPoint { time: number; a: number | null; b: number | null }

export const toSeries = (samples: MotionSample[], value: (s: MotionSample) => number): SeriesPoint[] =>
  samples.map((s) => ({ time: s.timestamp, value: value(s) }))

function valueAt(points: SeriesPoint[], time: number) {
  const i = points.findIndex((p) => p.time >= time)
  if (i < 0 || (i === 0 && points[0].time > time)) return null
  if (i === 0) return points[0].value
  const [p, q] = [points[i - 1], points[i]]
  return p.value + ((time - p.time) / (q.time - p.time)) * (q.value - p.value)
}

/** 2本の系列を、それぞれのインパクト推定が0になる共通の時間軸に載せる */
export function alignAtImpact(a: SeriesPoint[], impactA: number, b: SeriesPoint[], impactB: number, stepMs = 20): AlignedPoint[] {
  const from = Math.min(a[0].time - impactA, b[0].time - impactB)
  const to = Math.max(a[a.length - 1].time - impactA, b[b.length - 1].time - impactB)
  const result: AlignedPoint[] = []
  for (let time = Math.ceil(from / stepMs) * stepMs; time <= to; time += stepMs) {
    result.push({ time: time + 0, a: valueAt(a, time + impactA), b: valueAt(b, time + impactB) })
  }
  return result
}
