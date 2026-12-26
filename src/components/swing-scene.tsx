import { Line, OrbitControls } from "@react-three/drei"
import { Canvas, useThree } from "@react-three/fiber"
import { Component, useEffect, useMemo, useState, type ReactNode } from "react"
import { Quaternion, Vector3 } from "three"
import { Button } from "@/components/ui/button"
import { clubDirectionAt, type SwingEvents } from "@/lib/swing-analysis"
import type { Handedness } from "@/types/models"
import type { MotionSample, Vec3 } from "@/types/motion"

/** 基準座標（z が上）を Three.js の座標（y が上）へ */
const toScene = (v: Vec3) => new Vector3(v.x, v.z, -v.y)
const UP = new Vector3(0, 1, 0)

const VIEWS: Record<"正面" | "後方" | "上", [number, number, number]> = {
  正面: [0, 0.3, -3.6],
  後方: [3.5, 0.6, -0.6],
  上: [0.01, 3.7, -0.6],
}
type ViewName = keyof typeof VIEWS

/** 後方は「目標の反対側」なので、左打ちでは左右が逆になる */
const viewPosition = (name: ViewName, handedness: Handedness) => {
  const [x, y, z] = VIEWS[name]
  return [handedness === "left" ? -x : x, y, z] as const
}

function CameraRig({ view, handedness }: { view: { name: ViewName; key: number }; handedness: Handedness }) {
  const { camera, invalidate, gl } = useThree()
  useEffect(() => {
    camera.position.set(...viewPosition(view.name, handedness))
    camera.lookAt(0, 0, 0)
    invalidate()
  }, [view, handedness, camera, invalidate])
  useEffect(() => {
    // 縦のスワイプはページのスクロールに残し、横のドラッグで視点を回す
    const t = setTimeout(() => (gl.domElement.style.touchAction = "pan-y"))
    return () => clearTimeout(t)
  }, [gl])
  return <OrbitControls enableZoom={false} enablePan={false} onChange={() => invalidate()} />
}

function Trail({ samples, events, color }: { samples: MotionSample[]; events: SwingEvents; color: string }) {
  const { back, down, dots } = useMemo(() => {
    const path = (from: number, to: number) => {
      const n = Math.max(2, Math.ceil((to - from) / 8))
      return Array.from({ length: n + 1 }, (_, i) => toScene(clubDirectionAt(samples, from + ((to - from) * i) / n)))
    }
    return {
      // 振り下ろしと重なって隠れないよう、振り上げは内側に描く
      back: path(events.start, events.top).map((v) => v.multiplyScalar(0.8)),
      down: path(events.top, events.end),
      dots: samples
        .filter((s) => s.timestamp >= events.top && s.timestamp <= events.end)
        .map((s) => toScene(clubDirectionAt(samples, s.timestamp))),
    }
  }, [samples, events])
  return (
    <>
      <Line points={back} color="#59645d" lineWidth={2.5} dashed dashSize={0.05} gapSize={0.035} />
      <Line points={down} color={color} lineWidth={4} />
      {dots.map((p, i) => (
        <mesh key={i} position={p}>
          <sphereGeometry args={[0.028, 12, 12]} />
          <meshBasicMaterial color={color} />
        </mesh>
      ))}
      <mesh position={toScene(clubDirectionAt(samples, events.impact))}>
        <sphereGeometry args={[0.055, 20, 20]} />
        <meshBasicMaterial color="#ffd21f" />
      </mesh>
    </>
  )
}

function Club({ direction }: { direction: Vec3 }) {
  const tip = toScene(direction)
  const rotation = new Quaternion().setFromUnitVectors(UP, tip)
  return (
    <group quaternion={rotation}>
      <mesh position={[0, 0.5, 0]}>
        <cylinderGeometry args={[0.011, 0.015, 1, 10]} />
        <meshStandardMaterial color="#59645d" />
      </mesh>
      <mesh position={[0, 0.12, 0]}>
        <cylinderGeometry args={[0.024, 0.026, 0.26, 12]} />
        <meshStandardMaterial color="#18211c" />
      </mesh>
      <mesh position={[0, 1, 0]} scale={[1.4, 0.8, 1]}>
        <sphereGeometry args={[0.06, 20, 16]} />
        <meshStandardMaterial color="#18211c" />
      </mesh>
    </group>
  )
}

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <p className="grid h-full place-items-center p-6 text-center text-muted-foreground">
        この端末では3D表示を使えません。動きはグラフで確認できます。
      </p>
    ) : (
      this.props.children
    )
  }
}

export default function SwingScene({
  samples, events, handedness, time, color = "#1a7a48", label,
}: {
  samples: MotionSample[]
  events: SwingEvents
  handedness: Handedness
  time: number
  color?: string
  label: string
}) {
  const [view, setView] = useState<{ name: ViewName; key: number }>({ name: "正面", key: 0 })
  return (
    <div>
      <div className="h-72 overflow-hidden rounded-lg bg-muted sm:h-80" role="img" aria-label={label}>
        <SceneBoundary>
          <Canvas frameloop="demand" dpr={[1, 2]} camera={{ position: VIEWS.正面, fov: 40 }}>
            <ambientLight intensity={1.6} />
            <directionalLight position={[2, 4, -3]} intensity={1.8} />
            <gridHelper args={[4, 8, "#aab5a6", "#cdd5c7"]} position={[0, -1.05, 0]} />
            <Trail samples={samples} events={events} color={color} />
            <Club direction={clubDirectionAt(samples, time)} />
            <CameraRig view={view} handedness={handedness} />
          </Canvas>
        </SceneBoundary>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2" role="group" aria-label="見る向き">
        {(Object.keys(VIEWS) as ViewName[]).map((name) => (
          <Button key={name} variant="outline" size="sm" className="min-w-14" onClick={() => setView((v) => ({ name, key: v.key + 1 }))}>
            {name}
          </Button>
        ))}
        <span className="text-sm text-muted-foreground">横になぞると回せます</span>
      </div>
    </div>
  )
}
