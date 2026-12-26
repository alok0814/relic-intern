import { beforeEach, describe, expect, test } from "vitest"
import { installMemoryStorage } from "@/test-storage"
import { analyzeSwing } from "@/lib/swing-analysis"
import { createSwingDraft } from "@/lib/swing-draft"
import { generateSwing } from "@/lib/mock-swing"
import {
  deleteAllRecords, deleteClub, deleteGoal, getProfile, getSwing, getSwingSamples, listClubs, listGoals,
  listSessions, restoreDemoData, saveClub, saveGoal, saveSession, updateProfile, updateSwingNote,
} from "."

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
beforeEach(() => void installMemoryStorage())

const draftFor = async () => {
  const club = (await listClubs())[0]
  const r = createSwingDraft(
    generateSwing({ sampleRateHz: 25, backswingMs: 900, downswingMs: 300, peakRate: 27, handedness: "right", seed: 9 }), club)
  if (!r.ok) throw new Error(r.reason)
  return r.draft
}

describe("デモデータ", () => {
  test("練習8回・40スイングが新しい順に並び、4週間以内に収まる", async () => {
    const sessions = await listSessions()
    expect(sessions).toHaveLength(8)
    expect(sessions.flatMap((s) => s.swings)).toHaveLength(40)
    const times = sessions.map((s) => Date.parse(s.started_at))
    expect(times).toEqual([...times].sort((a, b) => b - a))
    expect(Date.now() - times[7]).toBeLessThan(28 * 86400_000)
    expect(times[0]).toBeLessThan(Date.now())
  })
  test("ドライバー・7番アイアン・ウェッジを含み、IDはUUID", async () => {
    const types = (await listClubs()).map((c) => c.type)
    expect(types).toEqual(expect.arrayContaining(["driver", "iron", "wedge"]))
    for (const s of await listSessions()) for (const w of s.swings) expect(w.id).toMatch(UUID)
  })
  test("保存された指標は時系列から計算し直した値と一致する", async () => {
    const clubs = await listClubs()
    for (const w of (await listSessions()).flatMap((s) => s.swings)) {
      const a = analyzeSwing(await getSwingSamples(w.id), clubs.find((c) => c.id === w.club_id)!.length_cm)
      if (!a.ok) throw new Error(a.reason)
      expect(a.tempoRatio).toBeCloseTo(w.tempo_ratio, 2)
      expect(a.estimatedSpeed).toBeCloseTo(w.estimated_speed, 2)
    }
  })
  test("最初より最近のほうがテンポが3.0に近い", async () => {
    const s = await listSessions()
    const off = (i: number) => Math.abs(3 - s[i].swings.reduce((n, w) => n + w.tempo_ratio, 0) / s[i].swings.length)
    expect(off(0)).toBeLessThan(off(7))
  })
})

describe("練習の保存", () => {
  test("保存したスイングを一覧・詳細・時系列で読み出せる", async () => {
    const draft = await draftFor()
    const saved = await saveSession([draft])
    expect((await listSessions())[0].id).toBe(saved.id)
    expect((await getSwing(saved.swings[0].id))?.tempo_ratio).toBe(draft.tempo_ratio)
    expect(await getSwingSamples(saved.swings[0].id)).toEqual(draft.samples)
  })
  test("容量不足なら日本語のエラーにし、中途半端な記録を残さない", async () => {
    await listSessions()
    const size = Array.from({ length: localStorage.length }, (_, i) => localStorage.getItem(localStorage.key(i)!)!.length)
      .reduce((a, b) => a + b, 0)
    const old = localStorage
    const full = installMemoryStorage(size + 100)
    for (let i = 0; i < old.length; i++) full.setItem(old.key(i)!, old.getItem(old.key(i)!)!)
    const keys = full.length
    await expect(saveSession([await draftFor()])).rejects.toThrow("保存できる容量")
    expect(await listSessions()).toHaveLength(8)
    expect(full.length).toBe(keys)
  })
})

test("クラブと期間で絞り込むと、該当するスイングだけを持つ練習が返る", async () => {
  const driver = (await listClubs()).find((c) => c.type === "driver")!
  const r = await listSessions({ clubId: driver.id, since: new Date(Date.now() - 14 * 86400_000).toISOString() })
  expect(r.length).toBeGreaterThan(0)
  expect(r.length).toBeLessThan(8)
  expect(r.flatMap((s) => s.swings).every((w) => w.club_id === driver.id)).toBe(true)
})
test("スイングのメモとプロフィールを更新できる", async () => {
  const id = (await listSessions())[0].swings[0].id
  await updateSwingNote(id, "右肘を意識")
  expect((await getSwing(id))?.note).toBe("右肘を意識")
  await updateProfile({ handedness: "left" })
  expect((await getProfile()).handedness).toBe("left")
})
test("記録のあるクラブは削除できず、記録のないクラブは削除できる", async () => {
  const [used] = await listClubs()
  await expect(deleteClub(used.id)).rejects.toThrow("記録")
  const c = await saveClub({ name: "5番ウッド", type: "wood", length_cm: 107 })
  await deleteClub(c.id)
  expect((await listClubs()).some((x) => x.id === c.id)).toBe(false)
})
test("目標を作成・編集・削除できる", async () => {
  const g = await saveGoal({ metric: "tempo_ratio", target_value: 3, due_date: "2027-01-31" })
  await saveGoal({ ...g, target_value: 2.8 })
  expect((await listGoals()).find((x) => x.id === g.id)?.target_value).toBe(2.8)
  await deleteGoal(g.id)
  expect((await listGoals()).some((x) => x.id === g.id)).toBe(false)
})
test("全削除すると空のまま残り、クラブは消えず、デモデータは戻せる", async () => {
  const id = (await listSessions())[0].swings[0].id
  await deleteAllRecords()
  expect(await listSessions()).toEqual([])
  expect(await listGoals()).toEqual([])
  expect(await getSwingSamples(id)).toEqual([])
  expect((await listClubs()).length).toBeGreaterThan(0)
  await restoreDemoData()
  expect(await listSessions()).toHaveLength(8)
})
