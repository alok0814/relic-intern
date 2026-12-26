import type { MotionSample } from "./motion"

/** Supabase のテーブルと1対1で対応する型。ID は UUID、日時は ISO 8601 */
export type Handedness = "right" | "left"
export type Plan = "free" | "pro" | "pro_plus"
export type ClubType = "driver" | "wood" | "utility" | "iron" | "wedge"
export type GoalMetric = "tempo_ratio" | "estimated_speed" | "weekly_sessions"
export type GoalStatus = "active" | "achieved"

export interface Profile {
  id: string
  display_name: string
  handedness: Handedness
  plan: Plan
}
export interface Club {
  id: string
  user_id: string
  name: string
  type: ClubType
  length_cm: number
}
export interface PracticeSession {
  id: string
  user_id: string
  started_at: string
  ended_at: string
  note: string
}
export interface Swing {
  id: string
  session_id: string
  user_id: string
  club_id: string
  recorded_at: string
  /** m/s */
  estimated_speed: number
  tempo_ratio: number
  /** rad/s */
  max_rotation_rate: number
  duration_ms: number
  sample_rate_hz: number
  note: string
}
export interface SwingSamples {
  swing_id: string
  user_id: string
  samples: MotionSample[]
}
export interface Goal {
  id: string
  user_id: string
  metric: GoalMetric
  target_value: number
  /** YYYY-MM-DD */
  due_date: string
  status: GoalStatus
}

/** 画面でよく使う、練習とそのスイングをまとめた形 */
export interface SessionWithSwings extends PracticeSession {
  swings: Swing[]
}
/** 計測直後、まだ保存していないスイング */
export interface SwingDraft {
  club_id: string
  recorded_at: string
  estimated_speed: number
  tempo_ratio: number
  max_rotation_rate: number
  duration_ms: number
  sample_rate_hz: number
  samples: MotionSample[]
}
