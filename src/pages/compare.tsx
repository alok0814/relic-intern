import { lazy, Suspense, useMemo } from "react"
import { Link, useSearchParams } from "react-router"
import { Delta, Loading, LoadError, MetricValue, PageHeader, Panel, PremiumBadge } from "@/components/common"
import { PlaybackControls } from "@/components/playback-controls"
import { EmptyState } from "@/components/swing-arc"
import { Legend, SwingChart } from "@/components/swing-chart"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useAsync } from "@/hooks/use-async"
import { usePlayback } from "@/hooks/use-playback"
import { SERIES } from "@/lib/chart-colors"
import { compareSwings } from "@/lib/compare"
import { formatDate, METRICS } from "@/lib/format"
import { alignAtImpact, toSeries } from "@/lib/series"
import type { TrendMetric } from "@/lib/stats"
import { analyzeSwing, rotationMagnitude, type SwingAnalysis } from "@/lib/swing-analysis"
import { getSwingSamples, listClubs, listSessions } from "@/services"
import type { Club, SessionWithSwings, Swing } from "@/types/models"
import type { MotionSample } from "@/types/motion"

const SwingScene = lazy(() => import("@/components/swing-scene"))
const COLOR_A = SERIES[1]
const COLOR_B = SERIES[0]
const ORDER: TrendMetric[] = ["tempo_ratio", "estimated_speed", "max_rotation_rate", "duration_ms"]

/** 指定がなければ、最新の1球と、同じクラブを使った前の練習の1球を選ぶ */
function pickPair(sessions: SessionWithSwings[], a: string | null, b: string | null) {
  const all = sessions.flatMap((s) => s.swings)
  const after = all.find((s) => s.id === b) ?? sessions[0]?.swings.at(-1)
  if (!after) return null
  const index = sessions.findIndex((s) => s.id === after.session_id)
  const before =
    all.find((s) => s.id === a) ??
    sessions.slice(index + 1).flatMap((s) => s.swings.filter((w) => w.club_id === after.club_id).slice(-1))[0] ??
    all.find((s) => s.id !== after.id)
  return before ? { before, after } : null
}

async function load(a: string | null, b: string | null) {
  const [sessions, clubs] = await Promise.all([listSessions(), listClubs()])
  const pair = pickPair(sessions, a, b)
  if (!pair) return { sessions, clubs, pair: null }
  const detail = async (swing: Swing) => {
    const samples = await getSwingSamples(swing.id)
    return { swing, samples, analysis: analyzeSwing(samples, clubs.find((c) => c.id === swing.club_id)?.length_cm ?? 100) }
  }
  const [before, after] = await Promise.all([detail(pair.before), detail(pair.after)])
  return { sessions, clubs, pair: { before, after } }
}

export function Component() {
  const [params, setParams] = useSearchParams()
  const a = params.get("a")
  const b = params.get("b")
  const { data, error, reload } = useAsync(() => load(a, b), [a, b])
  if (error) return <LoadError error={error} retry={reload} />
  if (!data) return <Loading />
  const { sessions, clubs, pair } = data

  return (
    <>
      <PageHeader title="比較" badge={<PremiumBadge />} />
      {!pair ? (
        <EmptyState title="比べるには2球以上の記録が必要です" action={<Button asChild variant="ball"><Link to="/measure">計測をはじめる</Link></Button>}>
          2球以上振ると、テンポや速さの違いを並べて見られます。
        </EmptyState>
      ) : (
        <Comparison
          sessions={sessions} clubs={clubs} {...pair}
          select={(key, id) =>
            setParams({ a: pair.before.swing.id, b: pair.after.swing.id, [key]: id }, { replace: true, preventScrollReset: true })
          }
        />
      )}
    </>
  )
}

interface Side { swing: Swing; samples: MotionSample[]; analysis: ReturnType<typeof analyzeSwing> }

function Comparison({ sessions, clubs, before, after, select }: {
  sessions: SessionWithSwings[]
  clubs: Club[]
  before: Side
  after: Side
  select: (key: "a" | "b", id: string) => void
}) {
  const { summary, next } = compareSwings(before.swing, after.swing)
  const same = before.swing.id === after.swing.id
  return (
    <div className="grid gap-6">
      <div className="grid gap-3 sm:grid-cols-2">
        <SwingSelect label="A 比べる元" color={COLOR_A} value={before.swing.id} onChange={(id) => select("a", id)} sessions={sessions} clubs={clubs} />
        <SwingSelect label="B 見たいスイング" color={COLOR_B} value={after.swing.id} onChange={(id) => select("b", id)} sessions={sessions} clubs={clubs} />
      </div>

      <section className="rounded-xl bg-turf-soft p-4 sm:p-5" aria-live="polite">
        <h2 className="mb-1 text-lg">AからBへの変化</h2>
        {same ? (
          <p>同じスイングを選んでいます。片方を別のスイングに変えてください。</p>
        ) : (
          <>
            <p className="text-lg">{summary.join("")}</p>
            <p className="mt-2">{next}</p>
          </>
        )}
      </section>

      <table className="w-full table-fixed">
        <caption className="sr-only">指標の差</caption>
        <thead>
          <tr className="text-sm">
            <th scope="col" className="w-[34%] pb-2 text-left font-normal"><span className="sr-only">指標</span></th>
            <th scope="col" className="pb-2 text-right"><Swatch color={COLOR_A} dashed />A</th>
            <th scope="col" className="pb-2 text-right"><Swatch color={COLOR_B} />B</th>
          </tr>
        </thead>
        <tbody>
          {ORDER.map((m) => (
            <tr key={m} className="border-t align-top">
              <th scope="row" className="py-3 text-left text-sm sm:text-base">
                {METRICS[m].label}
              </th>
              <td className="py-3 text-right">
                <MetricValue metric={m} value={before.swing[m]} className="text-2xl sm:text-4xl" />
              </td>
              <td className="py-3 text-right">
                <MetricValue metric={m} value={after.swing[m]} className="block text-2xl sm:text-4xl" />
                <Delta metric={m} before={before.swing[m]} after={after.swing[m]} label="差" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {before.analysis.ok && after.analysis.ok ? (
        <Overlay a={{ samples: before.samples, analysis: before.analysis }} b={{ samples: after.samples, analysis: after.analysis }} />
      ) : (
        <Panel>時系列のデータが足りないスイングがあるため、グラフと3Dを表示できません。</Panel>
      )}
    </div>
  )
}

const Swatch = ({ color, dashed }: { color: string; dashed?: boolean }) => (
  <svg width="24" height="6" className="mr-2 inline-block align-middle" aria-hidden>
    <line x1="1" x2="23" y1="3" y2="3" stroke={color} strokeWidth="4" strokeDasharray={dashed ? "7 4" : undefined} />
  </svg>
)

function Overlay({ a, b }: { a: { samples: MotionSample[]; analysis: SwingAnalysis }; b: { samples: MotionSample[]; analysis: SwingAnalysis } }) {
  const [ea, eb] = [a.analysis.events, b.analysis.events]
  // 0 = インパクト推定。再生も両方のインパクト推定がそろうように進める
  const playback = usePlayback(
    Math.min(ea.start - ea.impact, eb.start - eb.impact) - 100,
    Math.max(ea.end - ea.impact, eb.end - eb.impact) + 100,
  )
  const chart = useMemo(() => {
    const deg = (s: MotionSample) => (rotationMagnitude(s) * 180) / Math.PI
    return {
      data: alignAtImpact(toSeries(a.samples, deg), ea.impact, toSeries(b.samples, deg), eb.impact).map((p) => ({ ...p })),
      lines: [
        { key: "a", name: "A", color: COLOR_A, dashed: true },
        { key: "b", name: "B", color: COLOR_B },
      ],
      events: [{ time: 0, label: "インパクト推定" }],
    }
  }, [a, b, ea, eb])

  return (
    <Panel aria-labelledby="overlay">
      <h2 id="overlay" className="mb-3 text-lg">
        動きを重ねて見る
      </h2>
      <Legend items={[{ name: "A 比べる元", color: COLOR_A, dashed: true }, { name: "B 見たいスイング", color: COLOR_B }]} />
      <div className="mt-3">
        <SwingChart title="角速度（回る速さ）" unit="度/秒" {...chart} cursor={playback.time} />
      </div>
      <div className="sticky bottom-[5.75rem] z-10 -mx-4 my-3 border-y bg-card px-4 py-1 sm:-mx-5 sm:px-5 lg:static">
        <PlaybackControls playback={playback} origin={0} />
      </div>
      <Suspense fallback={<div className="grid h-72 place-items-center rounded-lg bg-muted">3Dを準備しています</div>}>
        <div className="grid gap-6 md:grid-cols-2">
          {([["A", a, ea, COLOR_A], ["B", b, eb, COLOR_B]] as const).map(([name, side, e, color]) => (
            <div key={name}>
              <h3 className="mb-2">
                <Swatch color={color} />
                {name}の回転の軌道
              </h3>
              <SwingScene samples={side.samples} events={e} handedness={side.analysis.handedness} time={e.impact + playback.time} color={color} label={`${name}のクラブの回転の軌道の3D表示`} />
            </div>
          ))}
        </div>
      </Suspense>
      <p className="mt-3 text-sm text-muted-foreground">
        2つのスイングを、インパクト推定が0秒になるように重ねています。3Dは手元を固定して、クラブの向きの変化だけを描いたものです。
      </p>
    </Panel>
  )
}

function SwingSelect({ label, color, value, onChange, sessions, clubs }: {
  label: string
  color: string
  value: string
  onChange: (id: string) => void
  sessions: SessionWithSwings[]
  clubs: Club[]
}) {
  const id = `select-${label[0]}`
  return (
    <div>
      <p id={id} className="mb-1 font-bold">
        <Swatch color={color} dashed={label.startsWith("A")} />
        {label}
      </p>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="w-full" aria-labelledby={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper" className="max-h-80">
          {sessions.map((s) => (
            <SelectGroup key={s.id}>
              <SelectLabel className="text-sm">{formatDate(s.started_at)}</SelectLabel>
              {s.swings.map((w, i) => (
                <SelectItem key={w.id} value={w.id}>
                  {formatDate(s.started_at)} {clubs.find((c) => c.id === w.club_id)?.name} {i + 1}球目
                </SelectItem>
              ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
