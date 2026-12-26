import { afterEach, beforeEach, expect, test, vi } from "vitest"
import type { MotionSample } from "@/types/motion"
import { analyzeSwing, isStill, sampleRateHz } from "@/lib/swing-analysis"
import { SwingDetector } from "@/lib/swing-detector"
import { MockMotionSource } from "./mock-motion-source"

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

const connected = async (o = {}) => {
  const s = new MockMotionSource({ connectDelayMs: 100, seed: 4, ...o })
  const p = s.connect()
  expect(s.state).toBe("connecting")
  await vi.advanceTimersByTimeAsync(100)
  await p
  return s
}
const record = (s: MockMotionSource) => {
  const got: MotionSample[] = []
  s.onSample((x) => got.push(x))
  return got
}

test("接続して開始すると、指定した頻度で静止サンプルが届く", async () => {
  const s = await connected({ sampleRateHz: 50 })
  const got = record(s)
  s.start()
  await vi.advanceTimersByTimeAsync(2000)
  s.stop()
  expect(sampleRateHz(got)).toBeCloseTo(50, 0)
  expect(isStill(got)).toBe(true)
  const n = got.length
  await vi.advanceTimersByTimeAsync(500)
  expect(got).toHaveLength(n)
})
test("デモのスイングを流すと検出器が1回のスイングとして解析できる", async () => {
  const s = await connected()
  const d = new SwingDetector()
  let found: MotionSample[] | null = null
  s.onSample((x) => { found ??= d.push(x) })
  s.start()
  await vi.advanceTimersByTimeAsync(1000)
  expect(found).toBeNull()
  s.demo.playSwing()
  await vi.advanceTimersByTimeAsync(4000)
  expect(found).not.toBeNull()
  expect(analyzeSwing(found!, 114).ok).toBe(true)
})
test("2回続けて流しても、それぞれ別のスイングとして検出される", async () => {
  const s = await connected()
  const d = new SwingDetector()
  let count = 0
  s.onSample((x) => { if (d.push(x)) count++ })
  s.start()
  for (let i = 0; i < 2; i++) { s.demo.playSwing(); await vi.advanceTimersByTimeAsync(4000) }
  expect(count).toBe(2)
})
test("接続失敗の状態を再現でき、直せば再接続できる", async () => {
  const s = new MockMotionSource({ connectDelayMs: 100 })
  s.demo.setScenario("connect_fail")
  const p = expect(s.connect()).rejects.toThrow()
  await vi.advanceTimersByTimeAsync(100)
  await p
  expect(s.state).toBe("disconnected")
  s.demo.setScenario("normal")
  const q = s.connect()
  await vi.advanceTimersByTimeAsync(100)
  await q
  expect(s.state).toBe("connected")
})
test("計測中の切断は状態の変化として通知される", async () => {
  const s = await connected()
  const states: string[] = []
  s.onStateChange((x) => states.push(x))
  s.demo.setScenario("lost")
  s.start()
  s.demo.playSwing()
  await vi.advanceTimersByTimeAsync(3000)
  expect(states.at(-1)).toBe("disconnected")
})
test("データ不足の状態では、検出されても解析はデータ不足になる", async () => {
  const s = await connected()
  const d = new SwingDetector()
  let found: MotionSample[] | null = null
  s.onSample((x) => { found ??= d.push(x) })
  s.demo.setScenario("sparse")
  s.start()
  await vi.advanceTimersByTimeAsync(500)
  s.demo.playSwing()
  await vi.advanceTimersByTimeAsync(4000)
  expect(found).not.toBeNull()
  expect(analyzeSwing(found!, 114)).toEqual({ ok: false, reason: "insufficient_data" })
})
