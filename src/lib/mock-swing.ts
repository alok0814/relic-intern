import type { Handedness } from "@/types/models"
import type { MotionSample, Vec3 } from "@/types/motion"
import { add, conjugate, cross, fromAxisAngle, fromBasis, multiply, rotateVec, scale } from "./quaternion"
import { createRandom } from "./random"

export interface MockSwingParams {
  sampleRateHz: number
  backswingMs: number
  downswingMs: number
  /** インパクト時のクラブの回転速度（rad/s） */
  peakRate: number
  handedness: Handedness
  seed: number
  startTimestamp?: number
}

const ADDRESS_S = 0.6
const FOLLOW_S = 0.5
const FINISH_S = 0.5
const FOLLOW_ANGLE = 3.4
const PLANE_TILT = 0.95 // 構えたクラブが水平から下を向く角度
const ROLL_RATIO = 0.12
const HAND_RATIO = 0.55 // クラブに対する手元の回転の割合
const HAND_RADIUS_M = 0.45
const G = 9.81

/**
 * 1つのスイング平面で動くクラブを式で表し、そこから姿勢・角速度・加速度を
 * すべて導く。別々に作らないので、グラフと3Dと指標が食い違わない。
 */
export function generateSwing(p: MockSwingParams): MotionSample[] {
  const rnd = createRandom(p.seed)
  const back = p.backswingMs / 1000
  const down = p.downswingMs / 1000
  const topAngle = Math.min(4, (p.peakRate * down) / 1.6)
  const downPow = (p.peakRate * down) / topAngle
  const followPow = Math.max(1.5, (p.peakRate * FOLLOW_S) / FOLLOW_ANGLE)
  const t1 = ADDRESS_S
  const t2 = t1 + back
  const t3 = t2 + down
  const t4 = t3 + FOLLOW_S

  /** 構えを0、飛球方向への回転を正とするクラブの角度 */
  const angleAt = (t: number) => {
    if (t <= t1) return 0
    if (t < t2) {
      const u = (t - t1) / back
      return -topAngle * u ** 3 * (10 - 15 * u + 6 * u * u)
    }
    if (t < t3) return -topAngle * (1 - ((t - t2) / down) ** downPow)
    if (t < t4) return FOLLOW_ANGLE * (1 - (1 - (t - t3) / FOLLOW_S) ** followPow)
    return FOLLOW_ANGLE
  }
  const rateAt = (t: number) => {
    if (t <= t1 || t >= t4) return 0
    if (t < t2) {
      const u = (t - t1) / back
      return (-topAngle / back) * 30 * u * u * (1 - u) ** 2
    }
    if (t < t3) return ((topAngle * downPow) / down) * ((t - t2) / down) ** (downPow - 1)
    return ((FOLLOW_ANGLE * followPow) / FOLLOW_S) * (1 - (t - t3) / FOLLOW_S) ** (followPow - 1)
  }

  // 基準座標：立つ人は +y（ボール側）を向き、z が鉛直上。右打ちの目標は左手側の -x
  const target: Vec3 = { x: p.handedness === "right" ? -1 : 1, y: 0, z: 0 }
  const address: Vec3 = { x: 0, y: Math.cos(PLANE_TILT), z: -Math.sin(PLANE_TILT) }
  const planeNormal = cross(address, target)
  // 端末の -y がクラブヘッド方向、z がスイング平面の法線
  const deviceY = scale(address, -1)
  const rest = fromBasis(cross(deviceY, planeNormal), deviceY, planeNormal)
  const clubDirection = (a: number) => add(scale(address, Math.cos(a)), scale(target, Math.sin(a)))

  const total = t4 + FINISH_S
  const dt = 1 / p.sampleRateHz
  const phase = rnd.next() * dt
  const t0 = p.startTimestamp ?? 0
  const samples: MotionSample[] = []
  const count = Math.floor((total - phase) / dt) + 1

  for (let i = 0; i < count; i++) {
    const t = phase + i * dt
    const angle = angleAt(t)
    const rate = rateAt(t)
    const attitude = multiply(
      multiply(fromAxisAngle(planeNormal, angle), rest),
      fromAxisAngle({ x: 0, y: -1, z: 0 }, angle * ROLL_RATIO),
    )
    const toDevice = conjugate(attitude)
    const club = clubDirection(angle)
    const omega = add(scale(planeNormal, rate), scale(club, rate * ROLL_RATIO))

    const handAngle = angle * HAND_RATIO
    const handRate = rate * HAND_RATIO
    const handAccel = ((rateAt(t + 0.004) - rateAt(t - 0.004)) / 0.008) * HAND_RATIO
    const outward = clubDirection(handAngle)
    const tangent = cross(planeNormal, outward)
    const accel = add(
      scale(outward, (-handRate * handRate * HAND_RADIUS_M) / G),
      scale(tangent, (handAccel * HAND_RADIUS_M) / G),
    )
    const noise = (k: number): Vec3 => ({ x: rnd.spread() * k, y: rnd.spread() * k, z: rnd.spread() * k })

    samples.push({
      timestamp: t0 + (t - phase) * 1000,
      attitude,
      rotationRate: add(rotateVec(toDevice, omega), noise(0.04)),
      userAcceleration: add(rotateVec(toDevice, accel), noise(0.02)),
      gravity: rotateVec(toDevice, { x: 0, y: 0, z: -1 }),
    })
  }
  return samples
}
