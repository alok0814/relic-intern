import { useMemo, useState } from "react"
import { StrobeArc } from "@/components/swing-arc"
import { Slider } from "@/components/ui/slider"
import { createSample } from "./sample-swing"

const DOWN_MS = 300
const describe = (t: number) =>
  t < 2.6 ? "振り上げが速く、切り返しが慌ただしくなりやすいテンポです。" : t > 3.4 ? "振り上げに、たっぷり時間を使うテンポです。" : "目安としてよく挙げられる、3対1に近いテンポです。"

/** 触ってテンポの意味が分かる見本。図はアプリと同じ計算で描く */
export function TempoLab() {
  const [tempo, setTempo] = useState(3)
  const { arc } = useMemo(() => createSample({ backswingMs: DOWN_MS * tempo, downswingMs: DOWN_MS, sampleRateHz: 30 }), [tempo])
  return (
    <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-16">
      <StrobeArc {...arc} className="mx-auto w-full max-w-sm lg:order-2 lg:max-w-lg" />
      <div>
        <h2 className="text-3xl sm:text-4xl lg:text-5xl">テンポを動かしてみる</h2>
        <p className="mt-4 max-w-lg text-lg">
          テンポは、振り上げが振り下ろしの何倍の長さかを表す数字です。つまみを動かすと、白い点の数が変わります。
        </p>
        <p className="num mt-8 text-8xl sm:text-9xl">
          {tempo.toFixed(1)}
          <span className="ml-2 text-3xl font-medium">: 1</span>
        </p>
        <Slider value={[tempo]} min={2} max={4} step={0.1} onValueChange={([v]) => setTempo(v)} aria-label="テンポ" className="mt-3 max-w-lg" />
        <div className="mt-3 grid max-w-lg gap-3" aria-hidden>
          {[["振り上げ", tempo], ["振り下ろし", 1]].map(([name, ratio]) => (
            <div key={name} className="grid grid-cols-[5.5rem_1fr] items-center">
              <span>{name}</span>
              <span className="flex items-center gap-2">
                <span className={name === "振り上げ" ? "h-4 rounded-sm border-2 border-turf bg-card" : "h-4 rounded-sm bg-turf"} style={{ width: `${Number(ratio) * 20}%` }} />
                <span className="num text-lg whitespace-nowrap">{((Number(ratio) * DOWN_MS) / 1000).toFixed(2)}秒</span>
              </span>
            </div>
          ))}
        </div>
        <p className="mt-5 min-h-14 max-w-lg" role="status">
          {describe(tempo)}
        </p>
      </div>
    </div>
  )
}
