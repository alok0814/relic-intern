import { AudioWaveform, ChevronLeft, GitCompareArrows, Sparkles } from "lucide-react"
import { lazy, Suspense, useMemo, useState } from "react"
import { Link, useParams } from "react-router"
import { toast } from "sonner"
import { Loading, LoadError, MetricHelp, MetricValue, PageHeader, Panel, PlanBadge } from "@/components/common"
import { PlaybackControls } from "@/components/playback-controls"
import { EmptyState } from "@/components/swing-arc"
import { SwingChart } from "@/components/swing-chart"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { useAsync } from "@/hooks/use-async"
import { usePlayback } from "@/hooks/use-playback"
import { SERIES } from "@/lib/chart-colors"
import { formatDate, formatTime, METRICS } from "@/lib/format"
import type { TrendMetric } from "@/lib/stats"
import { accelerationMagnitude, analyzeSwing, rotationMagnitude, type SwingAnalysis } from "@/lib/swing-analysis"
import { getSwing, getSwingSamples, listClubs, listSessions, updateSwingNote } from "@/services"
import type { Swing } from "@/types/models"
import type { MotionSample } from "@/types/motion"

const SwingScene = lazy(() => import("@/components/swing-scene"))
const ORDER: TrendMetric[] = ["tempo_ratio", "estimated_speed", "max_rotation_rate", "duration_ms"]

async function loadDetail(id: string) {
  const [swing, clubs, sessions] = await Promise.all([getSwing(id), listClubs(), listSessions()])
  if (!swing) return { swing: null }
  const samples = await getSwingSamples(id)
  const club = clubs.find((c) => c.id === swing.club_id)
  const siblings = sessions.find((s) => s.id === swing.session_id)?.swings ?? []
  return { swing, samples, club, siblings, analysis: analyzeSwing(samples, club?.length_cm ?? 100) }
}

export function Component() {
  const { id = "" } = useParams()
  const { data, error, reload } = useAsync(() => loadDetail(id), [id])
  if (error) return <LoadError error={error} retry={reload} />
  if (!data || (data.swing && data.swing.id !== id)) return <Loading />
  if (!data.swing) {
    return (
      <EmptyState title="このスイングは見つかりません" action={<Button asChild><Link to="/history">履歴を見る</Link></Button>}>
        記録が削除された可能性があります。
      </EmptyState>
    )
  }
  const { swing, samples, club, siblings, analysis } = data
  const position = siblings.findIndex((s) => s.id === swing.id)

  return (
    <>
      <Button asChild variant="ghost" className="-ml-3">
        <Link to="/history">
          <ChevronLeft aria-hidden />
          履歴
        </Link>
      </Button>
      <PageHeader title={`${club?.name ?? "クラブ"} ${position + 1}球目`}>
        <Button asChild variant="outline">
          <Link to={`/compare?b=${swing.id}`}>
            <GitCompareArrows aria-hidden />
            ほかのスイングと比べる
          </Link>
        </Button>
      </PageHeader>
      <p className="-mt-4 mb-4 text-muted-foreground">
        {formatDate(swing.recorded_at)} {formatTime(swing.recorded_at)}
      </p>
      <nav aria-label="同じ練習のスイング" className="mb-6 flex gap-2 overflow-x-auto pb-1">
        {siblings.map((s, i) => (
          <Button key={s.id} asChild variant={s.id === swing.id ? "default" : "outline"} size="icon">
            <Link to={`/swings/${s.id}`} replace aria-label={`${i + 1}球目`} aria-current={s.id === swing.id ? "page" : undefined}>
              <span className="num text-lg">{i + 1}</span>
            </Link>
          </Button>
        ))}
      </nav>

      <dl className="mb-6 grid grid-cols-2 gap-x-4 gap-y-6 lg:grid-cols-4">
        {ORDER.map((m) => (
          <div key={m}>
            <dt className="text-sm font-bold">{METRICS[m].label}</dt>
            <dd>
              <MetricValue metric={m} value={swing[m]} className="block py-1 text-5xl" />
              <span className="-ml-2 inline-block pt-2">
                <MetricHelp metric={m} />
              </span>
            </dd>
          </div>
        ))}
      </dl>

      {analysis.ok ? (
        <Motion samples={samples} analysis={analysis} />
      ) : (
        <Panel>このスイングは時系列のデータが足りないため、グラフと3Dを表示できません。</Panel>
      )}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <Note key={swing.id} swing={swing} />
        <Panel aria-labelledby="ai">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h2 id="ai" className="flex items-center gap-2 text-lg">
              <Sparkles className="size-5 text-turf" aria-hidden />
              スイングのAI診断
            </h2>
            <Badge variant="outline" className="border-foreground py-1">サンプル</Badge>
            <PlanBadge />
          </div>
          <p>振り上げから振り下ろしへの流れがなめらかです。次の練習では、トップで一呼吸おくつもりで振ると、テンポがそろいやすくなります。</p>
          <p className="mt-3 text-sm text-muted-foreground">
            これは表示例の固定文です。このスイングを診断した結果ではありません。
          </p>
        </Panel>
        <Panel aria-labelledby="rhythm" className="lg:col-span-2">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h2 id="rhythm" className="flex items-center gap-2 text-lg">
              <AudioWaveform className="size-5 text-turf" aria-hidden />
              リズム診断
            </h2>
            <Badge variant="outline" className="border-foreground py-1">サンプル</Badge>
            <PlanBadge plan="pro_plus" />
          </div>
          <div className="flex flex-wrap items-end gap-x-8 gap-y-2">
            <p className="text-3xl font-bold">ゆったり型</p>
            <p>
              近さ<span className="num ml-2 text-5xl">82</span> %
            </p>
          </div>
          <p className="mt-3">テンポと回る速さの変化から、「ゆったり型」「キレ型」のどちらのリズムに近いかを見ます。体のフォームは診断しません。</p>
          <p className="mt-3 text-sm text-muted-foreground">
            これは将来の機能の表示例です。このスイングを診断した結果ではありません。
          </p>
        </Panel>
      </div>
    </>
  )
}

function Motion({ samples, analysis }: { samples: MotionSample[]; analysis: SwingAnalysis }) {
  const { events } = analysis
  const playback = usePlayback(samples[0].timestamp, samples[samples.length - 1].timestamp)
  // グラフの横軸は、始動を0秒とする
  const { rotation, acceleration, marks } = useMemo(
    () => ({
      rotation: samples.map((s) => ({ time: s.timestamp - events.start, value: (rotationMagnitude(s) * 180) / Math.PI })),
      acceleration: samples.map((s) => ({ time: s.timestamp - events.start, value: accelerationMagnitude(s) })),
      marks: [
        { time: 0, label: "始動" },
        { time: events.top - events.start, label: "トップ" },
        { time: events.impact - events.start, label: "インパクト推定", row: 1 },
      ],
    }),
    [samples, events],
  )
  const lines = useMemo(() => [[{ key: "value", name: "角速度", color: SERIES[0] }], [{ key: "value", name: "加速度", color: SERIES[0] }]], [])
  const sec = (t: number) => `${((t - events.start) / 1000).toFixed(2)}秒`

  return (
    <Panel aria-labelledby="motion">
      <h2 id="motion" className="mb-3 text-lg">
        クラブの動き
      </h2>
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <Suspense fallback={<div className="grid h-72 place-items-center rounded-lg bg-muted sm:h-80">3Dを準備しています</div>}>
            <SwingScene
              samples={samples} events={events} handedness={analysis.handedness} time={playback.time}
              label="クラブの回転の軌道の3D表示。灰色の破線が振り上げ、緑の線が振り下ろしと振り抜き、黄色の球がインパクト推定の位置。"
            />
          </Suspense>
          <p className="mt-2 text-sm text-muted-foreground">
            手元を固定して、クラブの向きの変化だけを描いた「回転の軌道」です。実際に動いた位置とは異なります。内側の破線が振り上げ、緑が振り下ろし、黄色がインパクト推定です。
          </p>
        </div>
        <div className="space-y-2">
          <SwingChart title="角速度（回る速さ）" unit="度/秒" data={rotation} lines={lines[0]} events={marks} cursor={playback.time - events.start} />
          <SwingChart title="加速度（手元にかかる勢い）" unit="G" data={acceleration} lines={lines[1]} events={marks} cursor={playback.time - events.start} />
        </div>
      </div>
      <div className="sticky bottom-[5.75rem] z-10 -mx-4 mt-3 border-y bg-card px-4 py-1 sm:-mx-5 sm:px-5 lg:static lg:border-b-0">
        <PlaybackControls playback={playback} origin={events.start} />
      </div>
      <details className="mt-3">
        <summary className="flex min-h-11 cursor-pointer items-center font-bold text-turf">数値で見る</summary>
        <table className="w-full max-w-md">
          <tbody>
            {[
              ["トップまで", sec(events.top)],
              ["インパクト推定まで", sec(events.impact)],
              ["角速度の最大", `${Math.round(Math.max(...rotation.map((r) => r.value)))} 度/秒`],
              ["加速度の最大", `${Math.max(...acceleration.map((r) => r.value)).toFixed(1)} G`],
              ["1秒あたりの計測回数", `${analysis.sampleRateHz.toFixed(0)} 回`],
            ].map(([k, v]) => (
              <tr key={k} className="border-t">
                <th scope="row" className="py-2 text-left font-normal">{k}</th>
                <td className="num py-2 text-right text-lg">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-sm text-muted-foreground">
          インパクト推定は、クラブが構えたときの向きに戻った時刻です。ボールに当たった瞬間を直接測ったものではありません。
        </p>
      </details>
    </Panel>
  )
}

function Note({ swing }: { swing: Swing }) {
  const [text, setText] = useState(swing.note)
  const [saved, setSaved] = useState(swing.note)
  const save = async () => {
    try {
      await updateSwingNote(swing.id, text)
      setSaved(text)
      toast.success("メモを保存しました")
    } catch (e) {
      toast.error((e as Error).message)
    }
  }
  return (
    <Panel>
      <label htmlFor="note" className="mb-2 block text-lg font-bold">
        メモ
      </label>
      <Textarea id="note" value={text} onChange={(e) => setText(e.target.value)} rows={4} className="text-base" placeholder="意識したこと、当たりの感触など" />
      <Button className="mt-3" onClick={save} disabled={text === saved}>
        メモを保存
      </Button>
    </Panel>
  )
}
