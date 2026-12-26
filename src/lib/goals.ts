import type { Club, Goal, SessionWithSwings } from "@/types/models"
import { sessionStats, weeklySessionCount } from "./stats"

export interface GoalProgress {
  current: number | null
  /** 最初の記録。ここからの近づき方で進みを測る */
  baseline: number | null
  /** 0〜1 */
  ratio: number
  achieved: boolean
}
const TEMPO_TOLERANCE = 0.1
const clamp = (n: number) => Math.min(1, Math.max(0, n))

export function goalProgress(goal: Goal, sessions: SessionWithSwings[], clubs: Club[], now = new Date()): GoalProgress {
  const target = goal.target_value
  if (goal.metric === "weekly_sessions") {
    const current = weeklySessionCount(sessions, now)
    return { current, baseline: null, ratio: clamp(current / target), achieved: current >= target }
  }

  // クラブの長さで速度は大きく変わるため、速度の目標はドライバーだけで測る
  const drivers = new Set(clubs.filter((c) => c.type === "driver").map((c) => c.id))
  const values = [...sessions]
    .sort((a, b) => a.started_at.localeCompare(b.started_at))
    .map((s) => sessionStats(goal.metric === "estimated_speed" ? s.swings.filter((w) => drivers.has(w.club_id)) : s.swings))
    .filter((s) => s !== null)
    .map((s) => (goal.metric === "estimated_speed" ? s.speed : s.tempo))
  if (values.length === 0) return { current: null, baseline: null, ratio: 0, achieved: false }

  const baseline = values[0]
  const current = values[values.length - 1]
  const isTempo = goal.metric === "tempo_ratio"
  const achieved = isTempo ? Math.abs(current - target) <= TEMPO_TOLERANCE : current >= target
  if (achieved) return { current, baseline, ratio: 1, achieved }
  const distance = Math.abs(target - baseline)
  const ratio = distance === 0 ? 0 : clamp(1 - Math.abs(target - current) / distance)
  return { current, baseline, ratio, achieved }
}
