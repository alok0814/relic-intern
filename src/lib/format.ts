import type { ClubType, GoalMetric } from "@/types/models"
import type { TrendMetric } from "./stats"

const dateFmt = new Intl.DateTimeFormat("ja-JP", { month: "numeric", day: "numeric", weekday: "short" })
const timeFmt = new Intl.DateTimeFormat("ja-JP", { hour: "2-digit", minute: "2-digit" })
const shortFmt = new Intl.DateTimeFormat("ja-JP", { month: "numeric", day: "numeric" })

export const formatDate = (iso: string) => dateFmt.format(new Date(iso))
export const formatTime = (iso: string) => timeFmt.format(new Date(iso))
export const formatShortDate = (iso: string) => shortFmt.format(new Date(iso))

export const CLUB_TYPE_LABEL: Record<ClubType, string> = {
  driver: "ドライバー", wood: "ウッド", utility: "ユーティリティ", iron: "アイアン", wedge: "ウェッジ",
}

export interface MetricInfo {
  label: string
  unit: string
  digits: number
  /** 保存値（rad/s、ms など）から表示値への換算 */
  toDisplay: (v: number) => number
  help: string
}
export const METRICS: Record<TrendMetric, MetricInfo> = {
  tempo_ratio: {
    label: "テンポ", unit: ": 1", digits: 1, toDisplay: (v) => v,
    help: "振り上げにかけた時間が、振り下ろしの何倍かを表します。3.0なら、振り上げが3倍ゆっくりです。3.0前後がよく目安にされます。正解の値ではないので、毎回そろうことを大事にしてください。",
  },
  estimated_speed: {
    label: "推定スイング速度", unit: "m/s", digits: 1, toDisplay: (v) => v,
    help: "クラブの先が動く速さの目安です。クラブの回転の速さと長さから計算した推定値で、専用の計測器の値とは異なることがあります。同じクラブどうしで比べてください。",
  },
  max_rotation_rate: {
    label: "最大回転速度", unit: "度/秒", digits: 0, toDisplay: (v) => (v * 180) / Math.PI,
    help: "クラブが最も速く回った瞬間の速さです。360度/秒なら、1秒で1回転する速さです。計測の間隔によっては、本当の最大値より少し低く出ます。",
  },
  duration_ms: {
    label: "スイング時間", unit: "秒", digits: 2, toDisplay: (v) => v / 1000,
    help: "クラブが動き始めてから、振り終わるまでの時間です。長い、短いに良し悪しはありません。いつもの自分と比べるために使います。",
  },
}
export const formatMetric = (m: TrendMetric, v: number) => METRICS[m].toDisplay(v).toFixed(METRICS[m].digits)

export const GOAL_METRICS: Record<GoalMetric, { label: string; unit: string; digits: number; min: number; max: number; step: number; initial: number; hint: string }> = {
  tempo_ratio: { label: "テンポをそろえる", unit: ": 1", digits: 1, min: 1.5, max: 5, step: 0.1, initial: 3, hint: "3.0前後がよく目安にされます。" },
  estimated_speed: { label: "ドライバーの推定スイング速度", unit: "m/s", digits: 1, min: 10, max: 70, step: 0.5, initial: 36, hint: "今の記録より1〜2 m/s上くらいが始めやすい目標です。" },
  weekly_sessions: { label: "週に練習する回数", unit: "回", digits: 0, min: 1, max: 7, step: 1, initial: 2, hint: "続けやすい回数から始めましょう。" },
}
