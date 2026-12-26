import type { SessionWithSwings, Swing } from "@/types/models"

export interface SwingStats {
  count: number
  tempo: number
  /** テンポの標準偏差。小さいほど毎回そろっている */
  tempoSpread: number
  speed: number
  rotation: number
}
export type TrendMetric = "tempo_ratio" | "estimated_speed" | "max_rotation_rate" | "duration_ms"

const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length

export function sessionStats(swings: Swing[]): SwingStats | null {
  if (swings.length === 0) return null
  const tempos = swings.map((s) => s.tempo_ratio)
  const tempo = mean(tempos)
  return {
    count: swings.length,
    tempo,
    tempoSpread: Math.sqrt(mean(tempos.map((t) => (t - tempo) ** 2))),
    speed: mean(swings.map((s) => s.estimated_speed)),
    rotation: mean(swings.map((s) => s.max_rotation_rate)),
  }
}

/** 最新の練習で最も多く振ったクラブについて、同じクラブを使った直前の練習と比べる */
export function sessionDelta(sessionsNewestFirst: SessionWithSwings[]) {
  const [latest, ...older] = sessionsNewestFirst
  if (!latest || latest.swings.length === 0) return null
  const counts = new Map<string, number>()
  for (const s of latest.swings) counts.set(s.club_id, (counts.get(s.club_id) ?? 0) + 1)
  const clubId = [...counts].sort((a, b) => b[1] - a[1])[0][0]
  const pick = (s: SessionWithSwings) => s.swings.filter((w) => w.club_id === clubId)
  const before = older.find((s) => pick(s).length > 0)
  return {
    clubId,
    current: sessionStats(pick(latest))!,
    previous: before ? sessionStats(pick(before)) : null,
  }
}

export function startOfWeek(now: Date) {
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d
}

export function weeklySessionCount(sessions: SessionWithSwings[], now = new Date()) {
  const from = startOfWeek(now).getTime()
  return sessions.filter((s) => Date.parse(s.started_at) >= from).length
}

export type TrendPoint = { date: string } & Record<string, number | string>

/** 練習ごと・クラブごとの平均。グラフ用に古い順で返す */
export function clubTrend(sessions: SessionWithSwings[], metric: TrendMetric): TrendPoint[] {
  return [...sessions]
    .sort((a, b) => a.started_at.localeCompare(b.started_at))
    .map((s) => {
      const groups = new Map<string, Swing[]>()
      for (const w of s.swings) groups.set(w.club_id, [...(groups.get(w.club_id) ?? []), w])
      const point: TrendPoint = { date: s.started_at }
      for (const [club, swings] of groups) point[club] = mean(swings.map((w) => w[metric]))
      return point
    })
}
