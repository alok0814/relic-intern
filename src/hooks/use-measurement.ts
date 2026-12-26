import { useCallback, useEffect, useRef, useState } from "react"
import { isStill, rotationMagnitude } from "@/lib/swing-analysis"
import { SwingDetector } from "@/lib/swing-detector"
import { createSwingDraft } from "@/lib/swing-draft"
import { createMotionSource, type DemoScenario, type MotionSource } from "@/sensors"
import type { Club, Handedness, SwingDraft } from "@/types/models"
import type { MotionSample } from "@/types/motion"

const CALIBRATION_MS = 1500
const LIVE_UPDATE_MS = 100

export type FailureReason = "lost" | "insufficient_data" | "no_swing"
export type Phase =
  | { name: "select" }
  | { name: "connecting" }
  | { name: "connect_error" }
  | { name: "calibrating"; moving: boolean }
  | { name: "measuring" }
  | { name: "result"; draft: SwingDraft }
  | { name: "failed"; reason: FailureReason }

/** 計測の流れ。センサーは MotionSource を通してだけ扱う */
export function useMeasurement({ handedness, demoSampleRateHz }: { handedness: Handedness; demoSampleRateHz: number }) {
  const [phase, setPhaseState] = useState<Phase>({ name: "select" })
  const [drafts, setDrafts] = useState<SwingDraft[]>([])
  const [liveRate, setLiveRate] = useState(0)
  const [club, setClub] = useState<Club | null>(null)
  const [scenario, setScenarioState] = useState<DemoScenario>("normal")

  // センサーの通知は描画と別に届くため、最新の状態を ref でも持つ
  const phaseRef = useRef<Phase>(phase)
  const source = useRef<MotionSource | null>(null)
  const release = useRef<() => void>(() => {})
  const detector = useRef(new SwingDetector())
  const calibration = useRef<MotionSample[]>([])
  const lastLive = useRef(0)

  const setPhase = useCallback((p: Phase) => {
    phaseRef.current = p
    setPhaseState(p)
  }, [])

  const close = useCallback(() => {
    release.current()
    release.current = () => {}
    source.current?.disconnect()
    source.current = null
  }, [])
  useEffect(() => close, [close])

  const beginCalibration = useCallback(() => {
    calibration.current = []
    detector.current.reset()
    setLiveRate(0)
    setPhase({ name: "calibrating", moving: false })
    source.current?.start()
  }, [setPhase])

  const handleSample = useCallback(
    (sample: MotionSample, target: Club) => {
      const current = phaseRef.current.name
      if (current === "calibrating") {
        const recent = [...calibration.current, sample].filter((s) => sample.timestamp - s.timestamp <= CALIBRATION_MS)
        calibration.current = recent
        const still = isStill(recent)
        if (still && sample.timestamp - recent[0].timestamp >= CALIBRATION_MS * 0.85) setPhase({ name: "measuring" })
        else if (still === (phaseRef.current as { moving: boolean }).moving) setPhase({ name: "calibrating", moving: !still })
        return
      }
      if (current !== "measuring") return

      if (Math.abs(sample.timestamp - lastLive.current) >= LIVE_UPDATE_MS) {
        lastLive.current = sample.timestamp
        setLiveRate(rotationMagnitude(sample))
      }
      const finished = detector.current.push(sample)
      if (!finished) return
      source.current?.stop()
      const result = createSwingDraft(finished, target)
      if (!result.ok) return setPhase({ name: "failed", reason: result.reason })
      setDrafts((d) => [...d, result.draft])
      setPhase({ name: "result", draft: result.draft })
    },
    [setPhase],
  )

  const connect = useCallback(
    async (target: Club) => {
      close()
      setClub(target)
      const s = createMotionSource({ handedness, clubType: target.type, demoSampleRateHz })
      s.demo?.setScenario(scenario)
      source.current = s
      setPhase({ name: "connecting" })
      const offSample = s.onSample((x) => handleSample(x, target))
      const offState = s.onStateChange((state) => {
        const p = phaseRef.current.name
        if (state === "disconnected" && (p === "calibrating" || p === "measuring")) setPhase({ name: "failed", reason: "lost" })
      })
      release.current = () => {
        offSample()
        offState()
      }
      try {
        await s.connect()
        if (source.current === s) beginCalibration()
      } catch {
        if (source.current === s) setPhase({ name: "connect_error" })
      }
    },
    [beginCalibration, close, demoSampleRateHz, handedness, handleSample, scenario, setPhase],
  )

  return {
    phase, drafts, liveRate, club, scenario, connect,
    /** 接続が続いていれば構えから、切れていれば接続からやり直す */
    next: useCallback(() => {
      if (source.current?.state === "connected") beginCalibration()
      else if (club) void connect(club)
    }, [beginCalibration, club, connect]),
    backToSelect: useCallback(() => {
      close()
      setPhase({ name: "select" })
    }, [close, setPhase]),
    /** 直前の1球を記録から外す */
    discardLast: useCallback(() => {
      setDrafts((d) => d.slice(0, -1))
      if (source.current?.state === "connected") beginCalibration()
    }, [beginCalibration]),
    clearDrafts: useCallback(() => setDrafts([]), []),
    setScenario: useCallback((s: DemoScenario) => {
      setScenarioState(s)
      source.current?.demo?.setScenario(s)
    }, []),
    playDemoSwing: source.current?.demo ? () => source.current?.demo?.playSwing() : undefined,
  }
}
