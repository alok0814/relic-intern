import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { useEffect, useMemo, useRef, type RefObject } from "react"
import {
  DoubleSide, Euler, Group, InstancedMesh, MathUtils, Matrix4, MeshBasicMaterial, Object3D, PerspectiveCamera, PMREMGenerator, Quaternion, Vector3,
} from "three"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"
import { segment, smooth, swingTime } from "@/lib/lp-timeline"
import { sampleAt, type SampleSwing } from "./sample-swing"

/** スクロールから決まる、場面の進み具合。毎フレーム読むので state にしない */
export interface StageProgress {
  /** 各場面が画面に入ってくる度合い */
  enter: { attach: number; swing: number; result: number }
  /** 固定表示中の進み */
  attach: number
  swing: number
}

const UP = new Vector3(0, 1, 0)
const TILT = 0.95
const ADDRESS = new Vector3(0, -Math.sin(TILT), -Math.cos(TILT))
const TARGET = new Vector3(-1, 0, 0)
const HAND_RADIUS = 0.42
const HAND_RATIO = 0.55
const GREEN = "#14613a"
const BALL = "#ffd21f"

const direction = (a: number, out = new Vector3()) => out.copy(ADDRESS).multiplyScalar(Math.cos(a)).addScaledVector(TARGET, Math.sin(a))
const hands = (a: number, out = new Vector3()) => direction(a * HAND_RATIO, out).multiplyScalar(HAND_RADIUS)
const HEAD_AT_ADDRESS = hands(0).add(direction(0))
const BUTT_AT_ADDRESS = hands(0)

/** カメラ：全体、ホルダーの接写、スイング、結果 */
const CAMERAS = {
  hero: { position: new Vector3(-1.5, 0.35, -4.6), target: new Vector3(0, -0.12, 0) },
  attach: { position: new Vector3(-0.22, 0.12, -0.86), target: BUTT_AT_ADDRESS.clone().add(new Vector3(0, 0.075, 0.02)) },
  swing: { position: new Vector3(0.7, 0.3, -4.8), target: new Vector3(0, -0.12, 0) },
  result: { position: new Vector3(0, 0.1, -5), target: new Vector3(0, -0.12, 0) },
}

/** 映り込みを部品の中だけで作る。外部の画像は読み込まない */
function Reflections() {
  const { gl, scene } = useThree()
  useEffect(() => {
    const generator = new PMREMGenerator(gl)
    const map = generator.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = map
    scene.environmentIntensity = 0.45
    return () => {
      scene.environment = null
      map.dispose()
      generator.dispose()
    }
  }, [gl, scene])
  return null
}

/** 部品名と、分解したときのクラブ上の高さ */
const PARTS = [
  { name: "ふた", y: -0.223 },
  { name: "AirPods Pro", y: -0.153 },
  { name: "ホルダー", y: -0.08 },
  { name: "グリップ", y: 0.05 },
]
type LabelRefs = RefObject<(HTMLDivElement | null)[]>

/** 先端が +y。グリップの端が原点 */
function Club({ explode }: { explode: RefObject<number> }) {
  const holder = useRef<Group>(null)
  const pod = useRef<Group>(null)
  const lid = useRef<Group>(null)
  useFrame(() => {
    const e = explode.current
    // ふた、AirPods、ホルダーの順に離れ、逆の順に組み上がる
    holder.current!.position.y = -0.055 * smooth(segment(e, 0, 0.45))
    pod.current!.position.y = -0.028 - 0.115 * smooth(segment(e, 0.2, 0.75))
    lid.current!.position.y = -0.058 - 0.165 * smooth(segment(e, 0.4, 1))
  })
  return (
    <>
      <mesh position={[0, 0.58, 0]}>
        <cylinderGeometry args={[0.0065, 0.0095, 0.84, 24]} />
        <meshStandardMaterial color="#e8ece9" metalness={0.95} roughness={0.18} />
      </mesh>
      <mesh position={[0, 0.129, 0]}>
        <cylinderGeometry args={[0.0115, 0.0165, 0.25, 32]} />
        <meshStandardMaterial color="#18211c" roughness={0.75} />
      </mesh>
      {[0.06, 0.1, 0.14, 0.18, 0.22].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.0163 - y * 0.02, 0.0007, 8, 40]} />
          <meshStandardMaterial color="#5d6a62" roughness={0.6} />
        </mesh>
      ))}
      <ClubHead />

      <group ref={holder}>
        {/* カメラ側（+z）を切り欠き、中のAirPodsが見えるようにした筒 */}
        <mesh position={[0, -0.028, 0]}>
          <cylinderGeometry args={[0.024, 0.024, 0.06, 48, 1, true, 0.85, 2 * Math.PI - 1.7]} />
          <meshStandardMaterial color={BALL} roughness={0.42} side={DoubleSide} />
        </mesh>
        <mesh position={[0, 0.012, 0]}>
          <cylinderGeometry args={[0.024, 0.0205, 0.022, 48]} />
          <meshStandardMaterial color={BALL} roughness={0.42} />
        </mesh>
      </group>
      <group ref={pod}>
        <AirPod />
      </group>
      <group ref={lid}>
        <mesh>
          <cylinderGeometry args={[0.0255, 0.0255, 0.009, 48]} />
          <meshStandardMaterial color={BALL} roughness={0.42} />
        </mesh>
      </group>
    </>
  )
}

function AirPod() {
  const white = <meshPhysicalMaterial color="#ffffff" roughness={0.16} clearcoat={1} clearcoatRoughness={0.1} />
  return (
    <group rotation={new Euler(0, Math.PI + 0.5, 0)} scale={0.88}>
      <mesh position={[0, -0.009, 0]} scale={[1, 0.92, 0.86]}>
        <sphereGeometry args={[0.0135, 32, 24]} />
        {white}
      </mesh>
      <mesh position={[0.0135, -0.013, 0]} rotation={[0, 0, 0.95]} scale={[0.8, 1, 0.8]}>
        <sphereGeometry args={[0.0085, 24, 20]} />
        <meshStandardMaterial color="#d9dedb" roughness={0.65} />
      </mesh>
      <mesh position={[-0.0065, 0.009, 0]} rotation={[0, 0, 0.08]}>
        <capsuleGeometry args={[0.0046, 0.022, 8, 20]} />
        {white}
      </mesh>
      <mesh position={[-0.004, -0.013, -0.0112]} rotation={[0.1, 0, 0.5]} scale={[1, 0.45, 0.3]}>
        <sphereGeometry args={[0.0045, 16, 12]} />
        <meshStandardMaterial color="#18211c" />
      </mesh>
    </group>
  )
}

function ClubHead() {
  return (
    <group position={[0, 1, 0]}>
      <mesh position={[0, -0.02, 0]}>
        <cylinderGeometry args={[0.013, 0.009, 0.05, 20]} />
        <meshStandardMaterial color="#18211c" roughness={0.35} metalness={0.4} />
      </mesh>
      <group position={[0.012, 0.012, 0.045]} rotation={[0.62, 0, 0]}>
        <mesh scale={[0.95, 0.52, 1.1]}>
          <sphereGeometry args={[0.062, 40, 28]} />
          <meshPhysicalMaterial color="#18211c" roughness={0.28} clearcoat={1} />
        </mesh>
        <mesh position={[-0.043, -0.002, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.5, 1, 0.95]}>
          <cylinderGeometry args={[0.05, 0.05, 0.022, 36]} />
          <meshStandardMaterial color="#c9d0cb" metalness={0.8} roughness={0.35} />
        </mesh>
      </group>
    </group>
  )
}

/** 等しい時間の間隔で残る、連続写真のような残像 */
function Ghosts({ swing, time, opacity }: { swing: SampleSwing; time: RefObject<number>; opacity: RefObject<number> }) {
  const back = useRef<InstancedMesh>(null)
  const down = useRef<InstancedMesh>(null)
  const dots = useRef<InstancedMesh>(null)
  const backMaterial = useRef<MeshBasicMaterial>(null)
  const downMaterial = useRef<MeshBasicMaterial>(null)
  const dotMaterial = useRef<MeshBasicMaterial>(null)
  const { backPoints, downPoints } = useMemo(() => {
    const { top } = swing.analysis.events
    return {
      // 振り上げはゆっくりで点が密なので、間引いて見やすくする
      backPoints: swing.points.filter((p, i) => p.time < top && i % 3 === 0),
      downPoints: swing.points.filter((p) => p.time >= top),
    }
  }, [swing])

  useEffect(() => {
    const o = new Object3D()
    const q = new Quaternion()
    const dir = new Vector3()
    const place = (mesh: InstancedMesh, i: number, angle: number, dot: boolean) => {
      direction(angle, dir)
      hands(angle, o.position).addScaledVector(dir, dot ? 1 : 0.5)
      o.quaternion.copy(dot ? q.identity() : q.setFromUnitVectors(UP, dir))
      o.updateMatrix()
      mesh.setMatrixAt(i, o.matrix)
    }
    backPoints.forEach((p, i) => place(back.current!, i, p.angle, false))
    downPoints.forEach((p, i) => {
      place(down.current!, i, p.angle, false)
      place(dots.current!, i, p.angle, true)
    })
    for (const m of [back, down, dots]) m.current!.instanceMatrix.needsUpdate = true
  }, [backPoints, downPoints])

  useFrame(() => {
    // 時刻を過ぎた残像だけを描く
    const shown = (list: { time: number }[]) => list.filter((p) => p.time <= time.current + 0.5).length
    back.current!.count = shown(backPoints)
    down.current!.count = dots.current!.count = shown(downPoints)
    backMaterial.current!.opacity = 0.2 * opacity.current
    downMaterial.current!.opacity = 0.62 * opacity.current
    dotMaterial.current!.opacity = opacity.current
  })
  return (
    <>
      <instancedMesh ref={back} args={[undefined, undefined, backPoints.length]} frustumCulled={false}>
        <cylinderGeometry args={[0.003, 0.003, 1, 6]} />
        <meshBasicMaterial ref={backMaterial} color="#ffffff" transparent depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={down} args={[undefined, undefined, downPoints.length]} frustumCulled={false}>
        <cylinderGeometry args={[0.005, 0.005, 1, 6]} />
        <meshBasicMaterial ref={downMaterial} color="#ffffff" transparent depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={dots} args={[undefined, undefined, downPoints.length]} frustumCulled={false}>
        <sphereGeometry args={[0.024, 20, 16]} />
        <meshBasicMaterial ref={dotMaterial} color="#ffffff" transparent />
      </instancedMesh>
    </>
  )
}

function Stage({ swing, progress, reducedMotion, onTime, labels }: Props & { labels: LabelRefs }) {
  const { camera, size } = useThree()
  const club = useRef<Group>(null)
  const explode = useRef(0)
  const time = useRef(swing.analysis.events.start)
  const ghostOpacity = useRef(1)
  const intro = useRef(reducedMotion ? 1 : 0)
  const eased = useRef<StageProgress>({ enter: { attach: 0, swing: 0, result: 0 }, attach: 0, swing: 0 })
  const scratch = useMemo(() => ({ dir: new Vector3(), target: new Vector3(), position: new Vector3(), look: new Matrix4() }), [])

  useFrame((_, delta) => {
    const p = progress.current
    const e = eased.current
    const follow = (from: number, to: number) => (reducedMotion ? to : MathUtils.damp(from, to, 9, Math.min(delta, 0.05)))
    e.enter.attach = follow(e.enter.attach, p.enter.attach)
    e.enter.swing = follow(e.enter.swing, p.enter.swing)
    e.enter.result = follow(e.enter.result, p.enter.result)
    e.attach = follow(e.attach, p.attach)
    e.swing = follow(e.swing, p.swing)

    // 最初の一度だけ、スイングを自動で見せる
    if (intro.current < 1) intro.current = Math.min(1, intro.current + Math.min(delta, 0.05) / 2.4)
    const { events } = swing.analysis
    const inSwing = e.enter.swing > 0.5
    time.current = inSwing ? swingTime(e.swing, events) : swingTime(intro.current, events)

    // 接写へ移るあいだに残像を消し、クラブを構えの位置へ戻す
    const leaveHero = smooth(segment(e.enter.attach, 0, 0.7))
    ghostOpacity.current = inSwing ? 1 : 1 - leaveHero
    const angle = sampleAt(swing, time.current).angle * (inSwing ? 1 : 1 - leaveHero)
    club.current!.position.copy(hands(angle, scratch.position))
    club.current!.quaternion.setFromUnitVectors(UP, direction(angle, scratch.dir))
    explode.current = smooth(segment(e.enter.attach, 0.45, 1)) * (1 - segment(e.attach, 0.2, 0.8))

    const toAttach = smooth(e.enter.attach)
    const toSwing = smooth(e.enter.swing)
    const toResult = smooth(e.enter.result)
    const mix = (key: "position" | "target", out: Vector3) =>
      out.copy(CAMERAS.hero[key]).lerp(CAMERAS.attach[key], toAttach).lerp(CAMERAS.swing[key], toSwing).lerp(CAMERAS.result[key], toResult)
    const portrait = size.width < 1024
    mix("position", camera.position)
    mix("target", scratch.target)
    // 縦長の画面では、全体が入るまで離れる
    const back = portrait ? Math.max(1, MathUtils.lerp(MathUtils.lerp(0.95, 0.72, toAttach), 0.95, toSwing) / (size.width / size.height)) : 1
    camera.position.sub(scratch.target).multiplyScalar(back).add(scratch.target)
    camera.lookAt(scratch.target)
    // 文字の場所を空ける。PCは右へ、スマホは上へ寄せる
    const view = camera as PerspectiveCamera
    view.setViewOffset(size.width, size.height, portrait ? 0 : -size.width * 0.2, portrait ? size.height * 0.19 : 0, size.width, size.height)

    // 部品名は通常のHTMLなので、3D上の位置を画面の位置へ直して置く
    camera.updateMatrixWorld()
    club.current!.updateWorldMatrix(true, false)
    PARTS.forEach(({ y }, i) => {
      const el = labels.current[i]
      if (!el) return
      const at = club.current!.localToWorld(scratch.position.set(-0.034, y, 0)).project(camera)
      el.style.transform = `translate(${((at.x + 1) / 2) * size.width}px, ${((1 - at.y) / 2) * size.height}px) translateY(-50%)`
      el.style.opacity = String(segment(explode.current, 0.55, 0.9))
    })
    onTime(time.current, inSwing)
  })

  return (
    <>
      <group ref={club}>
        <Club explode={explode} />
      </group>
      <Ghosts swing={swing} time={time} opacity={ghostOpacity} />
      <mesh position={HEAD_AT_ADDRESS.clone().add(new Vector3(-0.09, 0, -0.03))}>
        <sphereGeometry args={[0.036, 32, 24]} />
        <meshStandardMaterial color={BALL} roughness={0.5} />
      </mesh>
      <mesh position={[0, HEAD_AT_ADDRESS.y - 0.06, HEAD_AT_ADDRESS.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.7, 72]} />
        <meshBasicMaterial color="#0f5231" />
      </mesh>
    </>
  )
}

interface Props {
  swing: SampleSwing
  progress: RefObject<StageProgress>
  reducedMotion: boolean
  onTime: (time: number, inSwing: boolean) => void
}

export default function StageScene({ active, ...props }: Props & { active: boolean }) {
  const labels: LabelRefs = useRef([])
  return (
    <div className="relative h-full overflow-hidden">
    <Canvas flat frameloop={active ? "always" : "never"} dpr={[1, 2]} camera={{ fov: 32, near: 0.05, far: 30, position: [-1.5, 0.35, -4.6] }}>
      <color attach="background" args={[GREEN]} />
      <Reflections />
      <directionalLight position={[-3, 5, -4]} intensity={1.7} />
      <ambientLight intensity={0.5} />
      <Stage {...props} labels={labels} />
    </Canvas>
      {PARTS.map(({ name }, i) => (
        <div
          key={name}
          ref={(el) => void (labels.current[i] = el)}
          className="pointer-events-none absolute top-0 left-0 flex items-center gap-2 text-sm font-bold whitespace-nowrap text-white opacity-0 sm:text-base"
        >
          <span className="h-px w-4 bg-white sm:w-10" />
          {name}
        </div>
      ))}
    </div>
  )
}
