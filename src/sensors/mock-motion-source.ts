import { generateSwing } from "@/lib/mock-swing"
import { createRandom } from "@/lib/random"
import type { Handedness } from "@/types/models"
import type { MotionSample } from "@/types/motion"
import type { ConnectionState, DemoControls, DemoScenario, MotionSource } from "./motion-source"

export interface MockMotionSourceOptions {
  sampleRateHz?: number
  handedness?: Handedness
  connectDelayMs?: number
  seed?: number
  /** スイングの速さの基準（rad/s）。クラブに合わせて変える */
  peakRate?: number
}

const SPARSE_RATE_HZ = 5
const LOST_AFTER_MS = 1300

export class MockMotionSource implements MotionSource {
  state: ConnectionState = "disconnected"
  readonly demo: DemoControls

  private readonly options: Required<MockMotionSourceOptions>
  private readonly random: ReturnType<typeof createRandom>
  private readonly sampleListeners = new Set<(s: MotionSample) => void>()
  private readonly stateListeners = new Set<(s: ConnectionState) => void>()
  private scenario: DemoScenario = "normal"
  private queue: MotionSample[] = []
  private idle: MotionSample
  private timer: ReturnType<typeof setInterval> | undefined
  private lostTimer: ReturnType<typeof setTimeout> | undefined
  private clock = 0

  constructor(options: MockMotionSourceOptions = {}) {
    this.options = { sampleRateHz: 25, handedness: "right", connectDelayMs: 900, seed: Date.now(), peakRate: 27, ...options }
    this.random = createRandom(this.options.seed)
    this.idle = this.createSwing()[0]
    this.demo = {
      playSwing: () => {
        if (!this.timer || this.queue.length > 0) return
        this.queue = this.createSwing()
        if (this.scenario === "lost") this.lostTimer = setTimeout(() => this.disconnect(), LOST_AFTER_MS)
      },
      setScenario: (s) => {
        this.scenario = s
        if (this.timer) {
          this.stop()
          this.start()
        }
      },
    }
  }

  async connect() {
    if (this.state === "connected") return
    this.setState("connecting")
    await new Promise((r) => setTimeout(r, this.options.connectDelayMs))
    if (this.scenario === "connect_fail") {
      this.setState("disconnected")
      throw new Error("AirPodsが見つかりません")
    }
    this.setState("connected")
  }

  disconnect() {
    this.stop()
    this.setState("disconnected")
  }

  start() {
    if (this.timer || this.state !== "connected") return
    this.timer = setInterval(() => this.emit(), 1000 / this.rate)
  }

  stop() {
    clearInterval(this.timer)
    clearTimeout(this.lostTimer)
    this.timer = undefined
    this.queue = []
  }

  onSample(listener: (s: MotionSample) => void) {
    this.sampleListeners.add(listener)
    return () => void this.sampleListeners.delete(listener)
  }

  onStateChange(listener: (s: ConnectionState) => void) {
    this.stateListeners.add(listener)
    return () => void this.stateListeners.delete(listener)
  }

  private get rate() {
    return this.scenario === "sparse" ? SPARSE_RATE_HZ : this.options.sampleRateHz
  }

  private emit() {
    this.clock += 1000 / this.rate
    const wobble = () => this.random.spread() * 0.04
    const sample = this.queue.shift() ?? {
      ...this.idle,
      rotationRate: { x: wobble(), y: wobble(), z: wobble() },
    }
    const stamped = { ...sample, timestamp: this.clock }
    this.sampleListeners.forEach((l) => l(stamped))
  }

  private createSwing() {
    const r = this.random
    return generateSwing({
      sampleRateHz: this.rate,
      backswingMs: 870 + r.spread() * 110,
      downswingMs: 310 + r.spread() * 25,
      peakRate: this.options.peakRate + r.spread() * 2,
      handedness: this.options.handedness,
      seed: Math.floor(r.next() * 2 ** 31),
    })
  }

  private setState(state: ConnectionState) {
    this.state = state
    this.stateListeners.forEach((l) => l(state))
  }
}
