import type { MotionSample } from "@/types/motion"
import { rotationMagnitude } from "./swing-analysis"

const ACTIVE_RATE = 6
const QUIET_RATE = 1
const QUIET_MS = 500
const MAX_ACTIVE_MS = 5000
const MAX_IDLE_BUFFER_MS = 4000

/** 連続するサンプルから「1回分の動き」が終わったことを見つける */
export class SwingDetector {
  private buffer: MotionSample[] = []
  private activeSince: number | null = null
  private quietSince: number | null = null

  /** 動きが終わった時点で、その前後を含むサンプルを返す。それ以外は null */
  push(sample: MotionSample): MotionSample[] | null {
    this.buffer.push(sample)
    const now = sample.timestamp
    const rate = rotationMagnitude(sample)

    if (this.activeSince === null) {
      if (rate > ACTIVE_RATE) this.activeSince = now
      while (now - this.buffer[0].timestamp > MAX_IDLE_BUFFER_MS) this.buffer.shift()
      return null
    }
    this.quietSince = rate < QUIET_RATE ? (this.quietSince ?? now) : null
    const finished = this.quietSince !== null && now - this.quietSince >= QUIET_MS
    if (!finished && now - this.activeSince < MAX_ACTIVE_MS) return null

    const result = this.buffer
    this.reset()
    return result
  }

  reset() {
    this.buffer = []
    this.activeSince = null
    this.quietSince = null
  }
}
