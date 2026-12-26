import { describe, expect, test } from "vitest"
import { analyzeSwing, isStill, sampleRateHz, trimToSwing } from "./swing-analysis"
import { generateSwing } from "./mock-swing"

const base = { sampleRateHz: 25, backswingMs: 900, downswingMs: 300, peakRate: 28, handedness: "right" as const, seed: 1 }
const ok = (o: Partial<typeof base> | { handedness: "left" } = {}, len = 114) => {
  const a = analyzeSwing(generateSwing({ ...base, ...o }), len)
  if (!a.ok) throw new Error(a.reason)
  return a
}

describe("sampleRateHz", () => {
  test("timestampの間隔から頻度を求める", () => {
    expect(sampleRateHz(generateSwing(base))).toBeCloseTo(25, 0)
    expect(sampleRateHz(generateSwing({ ...base, sampleRateHz: 100 }))).toBeCloseTo(100, 0)
  })
  test("1点以下なら0", () => expect(sampleRateHz([])).toBe(0))
})

describe("analyzeSwing", () => {
  test("始動・トップ・インパクト・終わりが時間順に並ぶ", () => {
    const { events: e } = ok()
    expect(e.start).toBeLessThan(e.top)
    expect(e.top).toBeLessThan(e.impact)
    expect(e.impact).toBeLessThan(e.end)
  })
  test("25Hzでもテンポを元の比率の近くに推定する", () => {
    expect(ok().tempoRatio).toBeGreaterThan(2.6)
    expect(ok().tempoRatio).toBeLessThan(3.4)
  })
  test("取得頻度を上げると真値3.0にさらに近づく", () => {
    expect(Math.abs(ok({ sampleRateHz: 100 }).tempoRatio - 3)).toBeLessThan(0.25)
  })
  test("ゆっくり上げるほどテンポ比が大きくなる", () => {
    expect(ok({ backswingMs: 1200 }).tempoRatio).toBeGreaterThan(ok({ backswingMs: 800 }).tempoRatio)
  })
  test("推定速度は最大回転速度×クラブの長さ", () => {
    const a = ok()
    expect(a.estimatedSpeed).toBeCloseTo(a.maxRotationRate * 1.14, 5)
    expect(a.maxRotationRate).toBeGreaterThan(22)
    expect(a.maxRotationRate).toBeLessThan(30)
  })
  test("左打ちでも同じように解析できる", () => {
    expect(ok({ handedness: "left" }).tempoRatio).toBeCloseTo(ok().tempoRatio, 0)
  })
  test("回転の向きから右打ち・左打ちを見分ける", () => {
    expect(ok().handedness).toBe("right")
    expect(ok({ handedness: "left" }).handedness).toBe("left")
  })
  test("スイング角はトップで負、フォローで正になる", () => {
    const { angles } = ok()
    expect(Math.min(...angles)).toBeLessThan(-3)
    expect(angles.at(-1)!).toBeGreaterThan(2)
  })
  test("静止だけならスイングなし", () => {
    const still = generateSwing(base).slice(0, 12)
    expect(analyzeSwing(still, 114)).toEqual({ ok: false, reason: "no_swing" })
  })
  test("点が少なすぎる・間隔が粗すぎるならデータ不足", () => {
    expect(analyzeSwing(generateSwing(base).slice(0, 4), 114)).toEqual({ ok: false, reason: "insufficient_data" })
    expect(analyzeSwing(generateSwing({ ...base, sampleRateHz: 5 }), 114)).toEqual({ ok: false, reason: "insufficient_data" })
  })
  test("途中に大きな欠けがあればデータ不足", () => {
    const s = generateSwing(base).filter((_, i) => i < 25 || i > 36)
    expect(analyzeSwing(s, 114)).toEqual({ ok: false, reason: "insufficient_data" })
  })
})

test("isStillは構えの静止と動作中を区別する", () => {
  const s = generateSwing(base)
  expect(isStill(s.slice(0, 12))).toBe(true)
  expect(isStill(s)).toBe(false)
  expect(isStill([])).toBe(false)
})

test("trimToSwingは前後の余白を落とし、解析結果をほぼ変えない", () => {
  const s = generateSwing(base)
  const lead = Array.from({ length: 50 }, (_, i) => ({ ...s[0], timestamp: s[0].timestamp - (50 - i) * 40 }))
  const long = [...lead, ...s]
  const a = analyzeSwing(long, 114)
  if (!a.ok) throw new Error("解析できない")
  const t = trimToSwing(long, a)
  expect(t.length).toBeLessThan(long.length - 30)
  const b = analyzeSwing(t, 114)
  expect(b.ok && b.tempoRatio).toBeCloseTo(a.tempoRatio, 1)
})
