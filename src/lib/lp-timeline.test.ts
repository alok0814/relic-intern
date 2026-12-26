import { expect, test } from "vitest"
import { enterProgress, pinnedProgress, segment, swingTime } from "./lp-timeline"

const events = { start: 100, top: 1000, impact: 1300, end: 1700 }

test("区間が画面の下端に来たら0、上端に着いたら1になる", () => {
  expect(enterProgress(900, 800)).toBe(0)
  expect(enterProgress(400, 800)).toBe(0.5)
  expect(enterProgress(-50, 800)).toBe(1)
})
test("固定表示のあいだに0から1へ進む", () => {
  expect(pinnedProgress(100, 2000, 800)).toBe(0)
  expect(pinnedProgress(-600, 2000, 800)).toBe(0.5)
  expect(pinnedProgress(-1200, 2000, 800)).toBe(1)
})
test("固定する余白がない区間でも割り算で壊れない", () => {
  expect(pinnedProgress(0, 800, 800)).toBe(0)
  expect(pinnedProgress(-10, 800, 800)).toBe(1)
})
test("segmentは範囲の外を0と1に丸める", () => {
  expect([0, 0.3, 0.5, 0.9].map((p) => segment(p, 0.2, 0.4))).toEqual([0, expect.closeTo(0.5), 1, 1])
})
test("スクロール量をスイングの節目に割り当て、戻ることなく進む", () => {
  expect(swingTime(0, events)).toBe(100)
  expect(swingTime(0.4, events)).toBeCloseTo(1000)
  expect(swingTime(0.75, events)).toBeCloseTo(1300)
  expect(swingTime(1, events)).toBe(1700)
  const t = Array.from({ length: 50 }, (_, i) => swingTime(i / 49, events))
  expect(t).toEqual([...t].sort((a, b) => a - b))
})
