import type { ClubType, Handedness } from "@/types/models"
import { MockMotionSource } from "./mock-motion-source"
import type { MotionSource } from "./motion-source"

export type { ConnectionState, DemoScenario, MotionSource } from "./motion-source"

const MOCK_PEAK_RATE: Record<ClubType, number> = { driver: 30, wood: 29, utility: 28, iron: 27, wedge: 24 }

/** 実センサーに切り替えるときは、ここで返す実装だけを差し替える */
export function createMotionSource(o: { handedness: Handedness; clubType: ClubType; demoSampleRateHz: number }): MotionSource {
  return new MockMotionSource({
    handedness: o.handedness,
    sampleRateHz: o.demoSampleRateHz,
    peakRate: MOCK_PEAK_RATE[o.clubType],
  })
}
