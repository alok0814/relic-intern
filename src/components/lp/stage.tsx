import { ArrowDown } from "lucide-react"
import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { Link } from "react-router"
import { StrobeArc } from "@/components/swing-arc"
import { Button } from "@/components/ui/button"
import { enterProgress, pinnedProgress } from "@/lib/lp-timeline"
import { createSample, sampleAt } from "./sample-swing"
import type { StageProgress } from "./stage-scene"

const StageScene = lazy(() => import("./stage-scene"))

/** 3Dを使えない端末では、同じスイングを平面の図で見せる */
class SceneBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

const Scene = ({ id, height, innerRef, children }: { id?: string; height: string; innerRef?: React.Ref<HTMLElement>; children: ReactNode }) => (
  <section id={id} ref={innerRef} className={height}>
    <div className="sticky top-0 mx-auto flex h-svh max-w-7xl items-end px-5 pb-8 lg:items-center lg:px-10 lg:pb-0">
      <div className="w-full lg:w-[44%]">{children}</div>
    </div>
  </section>
)

export function Stage() {
  const swing = useMemo(() => createSample({ backswingMs: 900, downswingMs: 300 }), [])
  const root = useRef<HTMLDivElement>(null)
  const attach = useRef<HTMLElement>(null)
  const swinging = useRef<HTMLElement>(null)
  const result = useRef<HTMLElement>(null)
  const rate = useRef<HTMLSpanElement>(null)
  const phase = useRef<HTMLSpanElement>(null)
  const progress = useRef<StageProgress>({ enter: { attach: 0, swing: 0, result: 0 }, attach: 0, swing: 0 })
  const [active, setActive] = useState(true)
  const [reducedMotion] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches)

  useEffect(() => {
    const update = () => {
      const vh = innerHeight
      const [a, s, r] = [attach, swinging, result].map((x) => x.current!.getBoundingClientRect())
      progress.current = {
        enter: { attach: enterProgress(a.top, vh), swing: enterProgress(s.top, vh), result: enterProgress(r.top, vh) },
        attach: pinnedProgress(a.top, a.height, vh),
        swing: pinnedProgress(s.top, s.height, vh),
      }
    }
    update()
    addEventListener("scroll", update, { passive: true })
    addEventListener("resize", update)
    // 画面の外では描画を止め、電池を使わない
    const watch = new IntersectionObserver(([e]) => setActive(e.isIntersecting))
    watch.observe(root.current!)
    return () => {
      removeEventListener("scroll", update)
      removeEventListener("resize", update)
      watch.disconnect()
    }
  }, [])

  const showTime = useCallback(
    (time: number, inSwing: boolean) => {
      if (!inSwing || !rate.current || !phase.current) return
      const { start, top, impact } = swing.analysis.events
      rate.current.textContent = String(Math.round(sampleAt(swing, time).rate))
      phase.current.textContent = time <= start ? "構え" : time < top ? "振り上げ" : time < impact ? "振り下ろし" : "振り抜き"
    },
    [swing],
  )

  const fallback = (
    <div className="mx-auto flex h-full max-w-7xl items-start justify-center pt-20 lg:items-center lg:justify-end lg:px-10 lg:pt-0">
      <StrobeArc {...swing.arc} className="w-[70%] max-w-sm rounded-full bg-background p-3 [--turf:#14613a] lg:max-w-lg" />
    </div>
  )

  return (
    <div ref={root} className="relative bg-turf text-white">
      <div className="sticky top-0 h-svh" aria-hidden>
        <SceneBoundary fallback={fallback}>
          <Suspense fallback={null}>
            <StageScene swing={swing} progress={progress} reducedMotion={reducedMotion} onTime={showTime} active={active} />
          </Suspense>
        </SceneBoundary>
        {/* スマホでは文字の下に3Dが重なるため、下側を背景色で隠して読めるようにする */}
        <div className="absolute inset-x-0 bottom-0 h-[52%] bg-linear-to-t from-turf from-75% to-transparent lg:hidden" />
      </div>

      <div className="relative -mt-[100svh]">
        <Scene height="h-svh">
          <h1 className="text-[2.6rem] leading-[1.2] tracking-tight sm:text-6xl lg:text-[min(4.4vw,4rem)] lg:whitespace-nowrap">
            <span className="inline-block">そのAirPodsで、</span>
            <br className="hidden lg:block" />
            <span className="inline-block">スイングが見える。</span>
          </h1>
          <p className="mt-4 max-w-md text-base sm:text-lg">
            クラブの端に付けて振ると、テンポや速さが数字と3Dで分かる。ゴルフを始めたばかりの人のためのアプリです。
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild variant="ball" size="lg">
              <Link to="/">デモを試す</Link>
            </Button>
            <Button asChild variant="ghost" size="lg" className="hover:bg-white/15 hover:text-white">
              <a href="#attach">
                しくみを見る
                <ArrowDown aria-hidden />
              </a>
            </Button>
          </div>
          <p className="mt-3 text-sm">開発中のため、デモではAirPodsにつながず、見本のデータを使います。</p>
        </Scene>

        <Scene id="attach" height="h-[220svh]" innerRef={attach}>
          <h2 className="text-4xl sm:text-5xl lg:text-6xl">付ける</h2>
          <p className="mt-4 max-w-md text-lg">
            3Dプリントの小さなホルダーにAirPods Proを入れ、グリップの端に差し込みます。使うのは片方だけ。クラブの加工はいりません。
          </p>
        </Scene>

        <Scene height="h-[340svh]" innerRef={swinging}>
          <h2 className="text-4xl sm:text-5xl lg:text-6xl">振る</h2>
          <p className="mt-4 max-w-md text-lg">AirPodsの中のセンサーで、クラブの向きと回る速さを読み取ります。</p>
          <p className="mt-5 flex items-end gap-4" aria-hidden>
            <span className="num text-7xl sm:text-8xl lg:text-9xl">
              <span ref={rate} className="inline-block min-w-[4ch]">0</span>
            </span>
            <span className="pb-1 leading-snug lg:pb-3">
              度/秒
              <span ref={phase} className="block text-xl font-bold text-ball">構え</span>
            </span>
          </p>
          <p className="sr-only">見本のスイングでは、振り上げはゆっくり、振り下ろしは一気に速くなり、ボールのあたりで最も速くなります。</p>
        </Scene>

        <Scene height="h-[150svh]" innerRef={result}>
          <h2 className="text-4xl sm:text-5xl lg:text-6xl">数字になる</h2>
          <dl className="mt-5 flex flex-wrap gap-x-10 gap-y-4">
            <div>
              <dt>テンポ</dt>
              <dd className="num text-7xl lg:text-8xl">
                {swing.analysis.tempoRatio.toFixed(1)}
                <span className="ml-1 text-2xl font-medium">: 1</span>
              </dd>
            </div>
            <div>
              <dt>推定スイング速度</dt>
              <dd className="num text-7xl lg:text-8xl">
                {swing.analysis.estimatedSpeed.toFixed(1)}
                <span className="ml-1 text-2xl font-medium">m/s</span>
              </dd>
            </div>
          </dl>
          <p className="mt-4 max-w-md">点は等しい時間の間隔で残ります。離れているところほど、クラブが速く動いています。</p>
          <p className="mt-2 text-sm">見本のスイングを計算した値です。</p>
        </Scene>
      </div>
    </div>
  )
}
