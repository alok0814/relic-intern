import { Flag, Lightbulb } from "lucide-react"
import { Link } from "react-router"
import { Delta, Loading, LoadError, MetricValue, Panel } from "@/components/common"
import { EmptyState, ProgressArc, StrobeArc } from "@/components/swing-arc"
import { Button } from "@/components/ui/button"
import { useAsync } from "@/hooks/use-async"
import { nextStep } from "@/lib/compare"
import { formatDate, GOAL_METRICS } from "@/lib/format"
import { goalProgress } from "@/lib/goals"
import { sessionDelta, sessionStats, weeklySessionCount } from "@/lib/stats"
import { analyzeSwing } from "@/lib/swing-analysis"
import { getSwingSamples, listClubs, listGoals, listSessions } from "@/services"

async function loadHome() {
  const [sessions, clubs, goals] = await Promise.all([listSessions(), listClubs(), listGoals()])
  const swing = sessions[0]?.swings.at(-1)
  const club = clubs.find((c) => c.id === swing?.club_id)
  const samples = swing ? await getSwingSamples(swing.id) : []
  const analysis = club ? analyzeSwing(samples, club.length_cm) : null
  const arc = analysis?.ok
    ? {
        handedness: analysis.handedness,
        angles: analysis.angles.filter((_, i) => inSwing(samples[i].timestamp, analysis.events)),
        topIndex: samples.filter((s) => s.timestamp >= analysis.events.start && s.timestamp <= analysis.events.top).length - 1,
      }
    : null
  return { sessions, clubs, goals, swing, club, arc }
}
const inSwing = (t: number, e: { start: number; end: number }) => t >= e.start && t <= e.end

function MeasureButton() {
  return (
    <Button asChild variant="ball" size="xl" className="w-full">
      <Link to="/measure">
        <Flag aria-hidden />
        計測をはじめる
      </Link>
    </Button>
  )
}

export function HomePage() {
  const { data, error, reload } = useAsync(loadHome)
  if (error) return <LoadError error={error} retry={reload} />
  if (!data) return <Loading />
  const { sessions, clubs, goals, swing, club, arc } = data
  const latest = sessions[0]

  if (!latest || !swing) {
    return (
      <div className="mx-auto max-w-md">
        <title>ホーム | ClubSense</title>
        <h1 className="sr-only">ホーム</h1>
        <EmptyState title="最初の1球を測ってみましょう">振ったあとに、テンポと速さがここに表示されます。</EmptyState>
        <MeasureButton />
      </div>
    )
  }

  const stats = sessionStats(latest.swings)!
  const delta = sessionDelta(sessions)!
  const clubName = clubs.find((c) => c.id === delta.clubId)?.name ?? "クラブ"
  const week = weeklySessionCount(sessions)

  return (
    <div className="grid gap-x-10 gap-y-7 lg:grid-cols-[1.15fr_1fr]">
      <title>ホーム | ClubSense</title>
      <h1 className="sr-only">ホーム</h1>

      <section aria-labelledby="last" >
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="last" className="text-xl">
            前回の練習
          </h2>
          <span className="text-muted-foreground">
            {formatDate(latest.started_at)}　{latest.swings.length}球
          </span>
        </div>
        {arc && (
          <Link to={`/swings/${swing.id}`} className="mt-2 block rounded-xl" aria-label="前回の最後の1球を詳しく見る">
            <StrobeArc {...arc} className="mx-auto w-full max-w-72 lg:max-w-md" />
            <span className="block text-center text-sm text-muted-foreground">
              最後の1球（{club?.name}）。点の間隔が広いほど、クラブが速い
            </span>
          </Link>
        )}
        <dl className="mt-4 grid grid-cols-2 gap-4">
          <div>
            <dt className="text-sm">{clubName}のテンポ</dt>
            <dd className="mt-1">
              <MetricValue metric="tempo_ratio" value={delta.current.tempo} className="block text-6xl" />
              {delta.previous && <Delta metric="tempo_ratio" before={delta.previous.tempo} after={delta.current.tempo} />}
            </dd>
          </div>
          <div>
            <dt className="text-sm">{clubName}の推定速度</dt>
            <dd className="mt-1">
              <MetricValue metric="estimated_speed" value={delta.current.speed} className="block text-6xl" />
              {delta.previous && <Delta metric="estimated_speed" before={delta.previous.speed} after={delta.current.speed} />}
            </dd>
          </div>
        </dl>
        {!delta.previous && <p className="mt-2 text-sm text-muted-foreground">同じクラブで次に練習すると、前回と比べられます。</p>}
      </section>

      <div className="grid content-start gap-7">
      <MeasureButton />

      <section aria-labelledby="advice" className="flex gap-3 rounded-xl bg-turf-soft p-4">
        <Lightbulb className="mt-0.5 size-6 shrink-0 text-turf" aria-hidden />
        <div>
          <h2 id="advice" className="text-base">
            今日のひとことアドバイス
          </h2>
          <p>{nextStep(stats.tempo)}</p>
        </div>
      </section>

        <section className="flex items-center justify-between gap-4 border-y py-3">
          <h2 className="text-base">今週の練習</h2>
          <p className="num text-4xl">
            {week}
            <span className="ml-1 text-base font-medium">回</span>
          </p>
        </section>
        <section aria-labelledby="goals">
          <div className="mb-2 flex items-center justify-between">
            <h2 id="goals" className="text-xl">
              目標
            </h2>
            <Button asChild variant="link" className="px-0">
              <Link to="/goals">目標を見る</Link>
            </Button>
          </div>
          {goals.length === 0 ? (
            <Panel>
              <p>まだ目標がありません。「週に2回練習する」のような小さな目標から始められます。</p>
            </Panel>
          ) : (
            <ul className="grid grid-cols-3 gap-3">
              {goals.slice(0, 3).map((g) => {
                const p = goalProgress(g, sessions, clubs)
                return (
                  <li key={g.id} className="text-center">
                    <ProgressArc ratio={p.ratio} className="mx-auto w-full max-w-28">
                      <span className="num text-2xl">
                        {Math.round(p.ratio * 100)}
                        <span className="text-sm">%</span>
                      </span>
                    </ProgressArc>
                    <span className="block text-sm leading-snug [word-break:auto-phrase]">{GOAL_METRICS[g.metric].label}</span>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
