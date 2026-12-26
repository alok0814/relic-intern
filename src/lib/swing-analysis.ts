import type { Handedness } from "@/types/models"
import type { MotionSample, Vec3 } from "@/types/motion"
import { cross, dot, norm, rotateVec, scale, slerp } from "./quaternion"

/**
 * 端末座標でクラブヘッドが伸びる向き。
 * 実機ではホルダーでの AirPods の固定向きに合わせてここを変える。
 */
export const CLUB_AXIS: Vec3 = { x: 0, y: -1, z: 0 }

const MIN_SAMPLES = 8
const MIN_RATE_HZ = 12
const MAX_GAP_MS = 200
const MIN_PEAK_RATE = 6
const START_RATE = 0.35
const END_RATE_RATIO = 0.08
const STILL_RATE = 0.5

export interface SwingEvents {
  /** すべて samples の timestamp と同じ時間軸（ミリ秒） */
  start: number
  top: number
  /** クラブが構えたときの向きに戻った時刻。ボールへの接触は検出していない */
  impact: number
  end: number
}
export interface SwingAnalysis {
  ok: true
  events: SwingEvents
  tempoRatio: number
  maxRotationRate: number
  estimatedSpeed: number
  durationMs: number
  sampleRateHz: number
  /** サンプルごとのスイング平面内の角度。構えが0、飛球方向が正（rad） */
  angles: number[]
  /** 回転軸の上下の向きで決まるため、水平方向の基準がどこでも判別できる */
  handedness: Handedness
}
export type AnalysisFailure = { ok: false; reason: "insufficient_data" | "no_swing" }

export function sampleRateHz(samples: MotionSample[]) {
  if (samples.length < 2) return 0
  const span = samples[samples.length - 1].timestamp - samples[0].timestamp
  return span > 0 ? ((samples.length - 1) * 1000) / span : 0
}

export const rotationMagnitude = (s: MotionSample) => norm(s.rotationRate)
export const accelerationMagnitude = (s: MotionSample) => norm(s.userAcceleration)

export function isStill(samples: MotionSample[]) {
  return samples.length > 0 && samples.every((s) => rotationMagnitude(s) < STILL_RATE)
}

/** a と b のあいだで値が target になる時刻を直線で補間する */
function crossingTime(ta: number, a: number, tb: number, b: number, target = 0) {
  return a === b ? tb : ta + ((target - a) / (b - a)) * (tb - ta)
}

/**
 * 角度が最も小さい（最も振り上げた）時刻を、前後3点を通る放物線の頂点で求める。
 * 25Hz では点の間隔が40msあるので、回転速度の符号の切り替わりだけでは早めに偏る。
 */
function lowestPointTime(t: number[], angles: number[], from: number, to: number) {
  let i = from
  for (let k = from; k <= to; k++) if (angles[k] < angles[i]) i = k
  if (i <= 0 || i >= t.length - 1) return t[i]
  const [a, b, c] = [angles[i - 1], angles[i], angles[i + 1]]
  const curve = a - 2 * b + c
  return curve <= 0 ? t[i] : t[i] + ((a - c) / (2 * curve)) * ((t[i + 1] - t[i - 1]) / 2)
}

/**
 * なめらかな動き出しでは回転速度がほぼ時間の2乗で増える。しきい値と、その4倍を
 * 超えた時刻の差から、しきい値を超えるまでの遅れを逆算して動き出しを求める。
 */
function estimateStart(t: number[], signed: number[], first: number, fastest: number) {
  if (first === 0) return t[0]
  const cross1 = crossingTime(t[first - 1], signed[first - 1], t[first], signed[first], -START_RATE)
  let i = first
  while (i < fastest && signed[i] > -START_RATE * 4) i++
  if (signed[i] > -START_RATE * 4) return cross1
  const cross2 = crossingTime(t[i - 1], signed[i - 1], t[i], signed[i], -START_RATE * 4)
  return Math.max(t[0], cross1 - (cross2 - cross1))
}

export function analyzeSwing(samples: MotionSample[], clubLengthCm: number): SwingAnalysis | AnalysisFailure {
  const rate = sampleRateHz(samples)
  if (samples.length < MIN_SAMPLES || rate < MIN_RATE_HZ) return { ok: false, reason: "insufficient_data" }
  for (let i = 1; i < samples.length; i++) {
    if (samples[i].timestamp - samples[i - 1].timestamp > MAX_GAP_MS) return { ok: false, reason: "insufficient_data" }
  }

  const magnitudes = samples.map(rotationMagnitude)
  const maxRotationRate = Math.max(...magnitudes)
  if (maxRotationRate < MIN_PEAK_RATE) return { ok: false, reason: "no_swing" }
  const peak = magnitudes.indexOf(maxRotationRate)

  // 最も速い瞬間の回転軸を「飛球方向への回転」とし、符号付きの回転速度にする
  const world = samples.map((s) => rotateVec(s.attitude, s.rotationRate))
  const axis = scale(world[peak], 1 / norm(world[peak]))
  const signed = world.map((w) => dot(w, axis))
  const t = samples.map((s) => s.timestamp)

  // トップ：回転が逆向きから飛球方向へ切り替わる瞬間
  let topIdx = peak
  while (topIdx > 0 && signed[topIdx - 1] > 0) topIdx--
  if (topIdx === 0) return { ok: false, reason: "no_swing" }

  // 始動：バックスイングが最も速い点からさかのぼって、ほぼ止まっていた時刻
  let startIdx = topIdx - 1
  for (let i = startIdx; i >= 0 && signed[i] <= STILL_RATE; i--) if (signed[i] < signed[startIdx]) startIdx = i
  if (signed[startIdx] > -START_RATE) return { ok: false, reason: "no_swing" }
  const fastestBack = startIdx
  while (startIdx > 0 && signed[startIdx - 1] < -START_RATE) startIdx--
  const start = estimateStart(t, signed, startIdx, fastestBack)

  const angles = clubAngles(samples, axis, Math.max(0, startIdx - 1))

  const top = lowestPointTime(t, angles, startIdx, peak)

  let impactIdx = topIdx
  while (impactIdx < samples.length && angles[impactIdx] < 0) impactIdx++
  const impact =
    impactIdx < samples.length && impactIdx > 0
      ? crossingTime(t[impactIdx - 1], angles[impactIdx - 1], t[impactIdx], angles[impactIdx])
      : t[peak]
  if (impact <= top || top <= start) return { ok: false, reason: "no_swing" }

  let endIdx = Math.max(peak, Math.min(impactIdx, samples.length - 1))
  while (endIdx < samples.length - 1 && signed[endIdx] > maxRotationRate * END_RATE_RATIO) endIdx++
  const end = Math.max(t[endIdx], impact)

  return {
    ok: true,
    events: { start, top, impact, end },
    tempoRatio: (top - start) / (impact - top),
    maxRotationRate,
    estimatedSpeed: (maxRotationRate * clubLengthCm) / 100,
    durationMs: end - start,
    sampleRateHz: rate,
    angles,
    handedness: axis.z >= 0 ? "right" : "left",
  }
}

/** クラブの向きを回転軸に垂直な面へ投影し、構えの向きからの角度を連続した値で返す */
function clubAngles(samples: MotionSample[], axis: Vec3, zeroIdx: number) {
  const directions = samples.map((s) => rotateVec(s.attitude, CLUB_AXIS))
  let total = 0
  const raw = directions.map((d, i) => {
    if (i > 0) {
      const prev = directions[i - 1]
      const flat = (v: Vec3) => dot(v, axis)
      total += Math.atan2(dot(cross(prev, d), axis), dot(prev, d) - flat(prev) * flat(d))
    }
    return total
  })
  return raw.map((a) => a - raw[zeroIdx])
}

/** 保存用に、スイングの前後だけ少し余白を残して切り出す */
export function trimToSwing(samples: MotionSample[], a: SwingAnalysis, marginMs = 400) {
  return samples.filter((s) => s.timestamp >= a.events.start - marginMs && s.timestamp <= a.events.end + marginMs)
}

/** 任意の時刻のクラブの向き（基準座標の単位ベクトル） */
export function clubDirectionAt(samples: MotionSample[], time: number): Vec3 {
  const i = samples.findIndex((s) => s.timestamp >= time)
  if (i === 0) return rotateVec(samples[0].attitude, CLUB_AXIS)
  if (i < 0) return rotateVec(samples[samples.length - 1].attitude, CLUB_AXIS)
  const a = samples[i - 1]
  const b = samples[i]
  const k = (time - a.timestamp) / (b.timestamp - a.timestamp)
  return rotateVec(slerp(a.attitude, b.attitude, k), CLUB_AXIS)
}
