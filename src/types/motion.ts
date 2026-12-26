/** センサー1サンプル。CoreMotion の CMDeviceMotion に合わせた形 */
export interface Vec3 { x: number; y: number; z: number }
export interface Quaternion { x: number; y: number; z: number; w: number }

export interface MotionSample {
  /** ミリ秒。基準時刻は問わない（差だけを使う） */
  timestamp: number
  /** 端末座標 → 基準座標（z が鉛直上向き）への回転 */
  attitude: Quaternion
  /** rad/s（端末座標） */
  rotationRate: Vec3
  /** 重力を除いた加速度。G（端末座標） */
  userAcceleration: Vec3
  /** 重力。G（端末座標） */
  gravity: Vec3
}
