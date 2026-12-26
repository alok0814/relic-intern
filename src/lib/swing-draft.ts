import type { Club, SwingDraft } from "@/types/models"
import type { MotionSample } from "@/types/motion"
import { analyzeSwing, trimToSwing, type AnalysisFailure } from "./swing-analysis"

const round = (n: number, digits = 4) => Number(n.toFixed(digits)) + 0 // -0 を 0 にそろえる
const roundAll = <T extends object>(o: T) =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, round(v as number)])) as T

/** 生のサンプルを、保存できる形（余白を除き、桁を丸め、指標を付けたもの）にする */
export function createSwingDraft(
  raw: MotionSample[],
  club: Pick<Club, "id" | "length_cm">,
  recordedAt = new Date(),
): { ok: true; draft: SwingDraft } | AnalysisFailure {
  const first = analyzeSwing(raw, club.length_cm)
  if (!first.ok) return first
  const trimmed = trimToSwing(raw, first)
  const t0 = trimmed[0].timestamp
  const samples = trimmed.map((s) => ({
    timestamp: round(s.timestamp - t0, 1),
    attitude: roundAll(s.attitude),
    rotationRate: roundAll(s.rotationRate),
    userAcceleration: roundAll(s.userAcceleration),
    gravity: roundAll(s.gravity),
  }))
  // 保存する時系列そのものから計算し、グラフと指標を必ず一致させる
  const a = analyzeSwing(samples, club.length_cm)
  if (!a.ok) return a
  return {
    ok: true,
    draft: {
      club_id: club.id,
      recorded_at: recordedAt.toISOString(),
      estimated_speed: round(a.estimatedSpeed),
      tempo_ratio: round(a.tempoRatio),
      max_rotation_rate: round(a.maxRotationRate),
      duration_ms: Math.round(a.durationMs),
      sample_rate_hz: round(a.sampleRateHz, 1),
      samples,
    },
  }
}
