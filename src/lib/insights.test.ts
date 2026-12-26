import { describe, expect, test } from "vitest"
import type { Club, Goal, SessionWithSwings, Swing } from "@/types/models"
import { compareSwings } from "./compare"
import { goalProgress } from "./goals"
import { alignAtImpact } from "./series"
import { clubTrend, sessionDelta, sessionStats, weeklySessionCount } from "./stats"

const swing = (tempo: number, speed = 30, club = "d"): Swing => ({
  id: "w", session_id: "s", user_id: "u", club_id: club, recorded_at: "2026-12-20T10:00:00Z", estimated_speed: speed,
  tempo_ratio: tempo, max_rotation_rate: speed / 1.14, duration_ms: 1700, sample_rate_hz: 25, note: "",
})
const session = (day: string, swings: Swing[]): SessionWithSwings => ({
  id: day, user_id: "u", started_at: `${day}T10:00:00+09:00`, ended_at: `${day}T11:00:00+09:00`, note: "", swings,
})
const clubs: Club[] = [
  { id: "d", user_id: "u", name: "ドライバー", type: "driver", length_cm: 114 },
  { id: "i", user_id: "u", name: "7番アイアン", type: "iron", length_cm: 94 },
]
const goal = (metric: Goal["metric"], target_value: number): Goal => ({
  id: "g", user_id: "u", metric, target_value, due_date: "2027-01-31", status: "active",
})
const now = new Date("2026-12-26T12:00:00+09:00") // 土曜

describe("stats", () => {
  test("平均とばらつきを求める", () => {
    const s = sessionStats([swing(2), swing(3), swing(4)])!
    expect(s.tempo).toBeCloseTo(3)
    expect(s.tempoSpread).toBeCloseTo(0.816, 2)
    expect(sessionStats([])).toBeNull()
  })
  test("前回比は同じクラブどうしで比べる", () => {
    const list = [
      session("2026-12-24", [swing(2.8, 34, "d"), swing(2.8, 34, "d"), swing(2.8, 25, "i")]),
      session("2026-12-22", [swing(2.5, 24, "i")]),
      session("2026-12-18", [swing(2.6, 32, "d")]),
    ]
    const d = sessionDelta(list)!
    expect(d.clubId).toBe("d")
    expect(d.previous!.speed).toBe(32)
    expect(d.current.speed).toBe(34)
  })
  test("今週の練習回数は月曜始まりで数える", () => {
    const list = ["2026-12-25", "2026-12-21", "2026-12-20"].map((d) => session(d, [swing(3)]))
    expect(weeklySessionCount(list, now)).toBe(2)
  })
  test("推移は古い順で、クラブごとの平均を持つ", () => {
    const t = clubTrend([session("2026-12-24", [swing(3), swing(2, 25, "i")]), session("2026-12-20", [swing(2)])], "tempo_ratio")
    expect(t).toMatchObject([{ d: 2 }, { d: 3, i: 2 }])
  })
})

describe("goalProgress", () => {
  const list = [session("2026-12-24", [swing(2.8, 34)]), session("2026-12-01", [swing(2.2, 30)])]
  test("テンポは最初の記録から目標への近づき方で測る", () => {
    const p = goalProgress(goal("tempo_ratio", 3), list, clubs, now)
    expect(p.current).toBeCloseTo(2.8)
    expect(p.ratio).toBeCloseTo(0.75)
    expect(p.achieved).toBe(false)
  })
  test("テンポは目標を通り過ぎても達成扱いにしない", () => {
    expect(goalProgress(goal("tempo_ratio", 2.5), list, clubs, now).achieved).toBe(false)
  })
  test("速度は達していれば達成", () => {
    expect(goalProgress(goal("estimated_speed", 34), list, clubs, now)).toMatchObject({ ratio: 1, achieved: true })
  })
  test("速度はドライバーの記録だけを使う", () => {
    const l = [session("2026-12-25", [swing(3, 25, "i")]), ...list]
    expect(goalProgress(goal("estimated_speed", 38), l, clubs, now).current).toBe(34)
  })
  test("記録がなければ現在値なし・進み0", () => {
    expect(goalProgress(goal("tempo_ratio", 3), [], clubs, now)).toMatchObject({ current: null, ratio: 0, achieved: false })
  })
  test("最初より後退しても進みは0未満にならない", () => {
    const l = [session("2026-12-24", [swing(2, 29)]), session("2026-12-01", [swing(2.5, 30)])]
    expect(goalProgress(goal("estimated_speed", 35), l, clubs, now).ratio).toBe(0)
  })
})

describe("compareSwings", () => {
  test("テンポが目安に近づいたことと速度の変化を文章にする", () => {
    const r = compareSwings(swing(2.3, 30), swing(2.9, 32))
    expect(r.summary.join("")).toContain("テンポが目安の3.0に近づいています")
    expect(r.summary.join("")).toContain("速く")
  })
  test("ほぼ同じなら変化なしと伝える", () => {
    expect(compareSwings(swing(2.9), swing(2.92)).summary).toEqual(["2つのスイングはほとんど同じ動きです。"])
  })
  test("遅くなっても責めず、次に試すことを1つ返す", () => {
    const r = compareSwings(swing(2.9, 32), swing(2.2, 29))
    expect(r.summary.join("")).not.toMatch(/悪|ダメ|失敗|残念/)
    expect(r.next.length).toBeGreaterThan(0)
  })
  test("クラブが違うときは速度を比べない", () => {
    const r = compareSwings(swing(2.9, 32, "d"), swing(2.9, 25, "i"))
    expect(r.summary.join("")).toContain("クラブが違う")
    expect(r.summary.join("")).not.toMatch(/速く|ゆっくりに/)
  })
})

test("alignAtImpactは2本の系列をインパクト推定=0秒で重ね、範囲外は欠けにする", () => {
  const a = [{ time: 0, value: 0 }, { time: 1000, value: 10 }]
  const b = [{ time: 500, value: 5 }, { time: 1500, value: 5 }]
  const r = alignAtImpact(a, 1000, b, 1000, 500)
  expect(r).toEqual([
    { time: -1000, a: 0, b: null }, { time: -500, a: 5, b: 5 }, { time: 0, a: 10, b: 5 }, { time: 500, a: null, b: 5 },
  ])
})
