import type { MotionSample } from "@/types/motion"

export type ConnectionState = "disconnected" | "connecting" | "connected"
export type DemoScenario = "normal" | "connect_fail" | "lost" | "sparse"

/** 実機にはない、デモ専用の操作。実センサーの実装では demo を持たせない */
export interface DemoControls {
  playSwing(): void
  setScenario(scenario: DemoScenario): void
}

/**
 * センサーの取得元。画面はこのインターフェースだけに依存する。
 * iOS 版では Capacitor プラグイン経由の実装を作り、sensors/index.ts で差し替える。
 */
export interface MotionSource {
  readonly state: ConnectionState
  /** 接続できなければ reject する */
  connect(): Promise<void>
  disconnect(): void
  start(): void
  stop(): void
  /** 戻り値を呼ぶと購読を解除する */
  onSample(listener: (sample: MotionSample) => void): () => void
  onStateChange(listener: (state: ConnectionState) => void): () => void
  readonly demo?: DemoControls
}
