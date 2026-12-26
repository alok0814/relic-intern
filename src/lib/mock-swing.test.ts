import { expect, test } from "vitest"
import { generateSwing } from "./mock-swing"
import { angleBetween, rotateVec } from "./quaternion"

const p = { sampleRateHz: 100, backswingMs: 900, downswingMs: 300, peakRate: 28, handedness: "right" as const, seed: 3 }

test("姿勢の変化と角速度が矛盾しない", () => {
  const s = generateSwing(p)
  for (let i = 1; i < s.length; i++) {
    const dt = (s[i].timestamp - s[i - 1].timestamp) / 1000
    const fromAttitude = angleBetween(s[i - 1].attitude, s[i].attitude) / dt
    const w = (k: number) => Math.hypot(s[k].rotationRate.x, s[k].rotationRate.y, s[k].rotationRate.z)
    expect(Math.abs(fromAttitude - (w(i) + w(i - 1)) / 2)).toBeLessThan(2)
  }
})
test("重力は基準座標に戻すと真下1Gになる", () => {
  for (const s of generateSwing(p)) {
    const g = rotateVec(s.attitude, s.gravity)
    expect(g.z).toBeCloseTo(-1, 2)
    expect(Math.hypot(g.x, g.y)).toBeLessThan(0.01)
  }
})
test("同じseedなら同じ波形", () => expect(generateSwing(p)).toEqual(generateSwing(p)))
test("加速度はダウンスイングで最も大きい", () => {
  const s = generateSwing(p)
  const mag = s.map((x) => Math.hypot(x.userAcceleration.x, x.userAcceleration.y, x.userAcceleration.z))
  const t = s[mag.indexOf(Math.max(...mag))].timestamp - s[0].timestamp
  expect(t).toBeGreaterThan(1500)
  expect(t).toBeLessThan(2100)
})

test("右打ちは、ボールに向かって立つ人の左側へ振り抜く。左打ちは逆", () => {
  // 構えでクラブは +y（ボール側）を向くので、立つ人の左は -x
  const followX = (handedness: "right" | "left") => {
    const s = generateSwing({ ...p, handedness })
    const quarter = s.find((x) => x.timestamp - s[0].timestamp > 1830)!
    return rotateVec(quarter.attitude, { x: 0, y: -1, z: 0 }).x
  }
  expect(followX("right")).toBeLessThan(-0.3)
  expect(followX("left")).toBeGreaterThan(0.3)
})
