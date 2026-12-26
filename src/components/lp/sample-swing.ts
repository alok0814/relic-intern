import { generateSwing } from "@/lib/mock-swing"
import { analyzeSwing, rotationMagnitude } from "@/lib/swing-analysis"

/** LPで見せる見本のスイング。アプリと同じ生成と解析を通す */
export function createSample(p: { backswingMs: number; downswingMs: number; peakRate?: number; sampleRateHz?: number; seed?: number }) {
  const samples = generateSwing({ sampleRateHz: 40, peakRate: 28, seed: 2, handedness: "right", ...p })
  const analysis = analyzeSwing(samples, 114)
  if (!analysis.ok) throw new Error(analysis.reason)
  const { start, top, end } = analysis.events
  const points = samples
    .map((s, i) => ({ time: s.timestamp, angle: analysis.angles[i], rate: (rotationMagnitude(s) * 180) / Math.PI }))
    .filter((s) => s.time >= start && s.time <= end)
  return {
    analysis,
    points,
    arc: {
      angles: points.map((s) => s.angle),
      topIndex: points.filter((s) => s.time <= top).length - 1,
      handedness: analysis.handedness,
    },
  }
}
export type SampleSwing = ReturnType<typeof createSample>

/** 点と点のあいだを補間して、任意の時刻の角度と回転速度を返す */
export function sampleAt({ points }: SampleSwing, time: number) {
  const i = points.findIndex((p) => p.time >= time)
  if (i === 0) return points[0]
  if (i < 0) return points[points.length - 1]
  const [a, b] = [points[i - 1], points[i]]
  const k = (time - a.time) / (b.time - a.time)
  return { time, angle: a.angle + (b.angle - a.angle) * k, rate: a.rate + (b.rate - a.rate) * k }
}
