import { generateSwing } from "@/lib/mock-swing"
import { createRandom } from "@/lib/random"
import { createSwingDraft } from "@/lib/swing-draft"
import type { Club, Goal, PracticeSession, Profile, Swing, SwingSamples } from "@/types/models"

type ClubKey = "driver" | "iron" | "wedge"
const PEAK_RATE: Record<ClubKey, number> = { driver: 26.5, iron: 24.5, wedge: 21.5 }

/** 何日前か、上達度（0〜1）、振ったクラブ、メモ。5回目は調子の悪い日 */
const PLAN: { daysAgo: number; skill: number; clubs: ClubKey[]; note: string }[] = [
  { daysAgo: 26, skill: 0, clubs: ["iron", "iron", "iron", "iron", "iron"], note: "はじめての計測" },
  { daysAgo: 23, skill: 0.18, clubs: ["iron", "iron", "iron", "driver", "driver"], note: "" },
  { daysAgo: 20, skill: 0.3, clubs: ["wedge", "wedge", "iron", "iron", "iron"], note: "" },
  { daysAgo: 16, skill: 0.52, clubs: ["driver", "driver", "driver", "iron", "iron"], note: "ゆっくり上げるのを意識" },
  { daysAgo: 12, skill: 0.22, clubs: ["driver", "driver", "driver", "wedge", "wedge"], note: "少し疲れ気味" },
  { daysAgo: 9, skill: 0.6, clubs: ["iron", "iron", "iron", "driver", "driver"], note: "" },
  { daysAgo: 5, skill: 0.74, clubs: ["wedge", "wedge", "iron", "iron", "iron"], note: "" },
  { daysAgo: 2, skill: 0.92, clubs: ["driver", "driver", "driver", "iron", "iron"], note: "リズムがつかめてきた" },
]

export function createSeed(now = new Date()) {
  const rnd = createRandom(20240814)
  const userId = rnd.uuid()
  const profile: Profile = { id: userId, display_name: "ゲスト", handedness: "right", plan: "free" }
  const club = (name: string, type: Club["type"], length_cm: number): Club => ({ id: rnd.uuid(), user_id: userId, name, type, length_cm })
  const byKey: Record<ClubKey, Club> = {
    driver: club("ドライバー", "driver", 114),
    iron: club("7番アイアン", "iron", 94),
    wedge: club("ウェッジ", "wedge", 89),
  }

  const sessions: PracticeSession[] = []
  const swings: Swing[] = []
  const samples: SwingSamples[] = []
  for (const plan of PLAN) {
    const started = new Date(now)
    started.setDate(started.getDate() - plan.daysAgo)
    started.setHours(18, 10 + Math.floor(rnd.next() * 40), 0, 0)
    const at = (minutes: number) => new Date(started.getTime() + minutes * 60_000)
    const sessionId = rnd.uuid()
    sessions.push({ id: sessionId, user_id: userId, started_at: started.toISOString(), ended_at: at(42).toISOString(), note: plan.note })

    plan.clubs.forEach((key, i) => {
      const loose = 1 - plan.skill * 0.65 // 上達するほど、ばらつきが小さくなる
      const downswingMs = 345 - plan.skill * 40 + rnd.spread() * 18 * loose
      const tempo = 2.4 + plan.skill * 0.75 + rnd.spread() * 0.4 * loose
      const raw = generateSwing({
        sampleRateHz: 25,
        downswingMs,
        backswingMs: downswingMs * tempo,
        peakRate: PEAK_RATE[key] + plan.skill * 4 + rnd.spread() * 1.6 * loose,
        handedness: "right",
        seed: Math.floor(rnd.next() * 2 ** 31),
      })
      const result = createSwingDraft(raw, byKey[key], at(4 + i * 7))
      if (!result.ok) throw new Error(`デモデータを作れません: ${result.reason}`)
      const { samples: series, ...metrics } = result.draft
      const id = rnd.uuid()
      swings.push({ id, session_id: sessionId, user_id: userId, note: "", ...metrics })
      samples.push({ swing_id: id, user_id: userId, samples: series })
    })
  }

  const due = (days: number) => {
    const d = new Date(now)
    d.setDate(d.getDate() + days)
    return toDateString(d)
  }
  const goal = (metric: Goal["metric"], target_value: number, days: number): Goal => ({
    id: rnd.uuid(), user_id: userId, metric, target_value, due_date: due(days), status: "active",
  })
  return {
    profile,
    clubs: Object.values(byKey),
    sessions,
    swings,
    samples,
    goals: [goal("tempo_ratio", 3, 30), goal("estimated_speed", 36, 60), goal("weekly_sessions", 3, 14)],
  }
}

/** 端末の時間帯での YYYY-MM-DD */
export function toDateString(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}
