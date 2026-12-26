import { ChevronRight } from "lucide-react"
import { useMemo, useState } from "react"
import { Link } from "react-router"
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { Loading, LoadError, MetricHelp, PageHeader, Panel, PremiumBadge } from "@/components/common"
import { EmptyState } from "@/components/swing-arc"
import { Legend } from "@/components/swing-chart"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useAsync } from "@/hooks/use-async"
import { clubColor } from "@/lib/chart-colors"
import { formatDate, formatMetric, formatShortDate, formatTime, METRICS } from "@/lib/format"
import { clubTrend, sessionStats, type TrendMetric } from "@/lib/stats"
import { listClubs, listSessions } from "@/services"
import type { Club, SessionWithSwings } from "@/types/models"

const PERIODS = { "7": "1週間", "14": "2週間", "28": "4週間", all: "すべての期間" }
type Period = keyof typeof PERIODS
const since = (p: Period) => (p === "all" ? undefined : new Date(Date.now() - Number(p) * 86400_000).toISOString())

export function Component() {
  const [clubId, setClubId] = useState("all")
  const [period, setPeriod] = useState<Period>("all")
  const { data, error, reload } = useAsync(async () => {
    const [clubs, sessions] = await Promise.all([
      listClubs(),
      listSessions({ clubId: clubId === "all" ? undefined : clubId, since: since(period) }),
    ])
    return { clubs, sessions }
  }, [clubId, period])

  if (error) return <LoadError error={error} retry={reload} />
  if (!data) return <Loading />
  const { clubs, sessions } = data
  const filtered = clubId !== "all" || period !== "all"

  return (
    <>
      <PageHeader title="履歴" />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:max-w-md">
        <Select value={clubId} onValueChange={setClubId}>
          <SelectTrigger className="w-full" aria-label="クラブで絞り込む">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">すべてのクラブ</SelectItem>
            {clubs.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={period} onValueChange={(v) => setPeriod(v as Period)}>
          <SelectTrigger className="w-full" aria-label="期間で絞り込む">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(PERIODS).map(([k, label]) => (
              <SelectItem key={k} value={k}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {sessions.length === 0 ? (
        filtered ? (
          <EmptyState
            title="この条件の練習はありません"
            action={
              <Button variant="outline" onClick={() => { setClubId("all"); setPeriod("all") }}>
                絞り込みを外す
              </Button>
            }
          >
            クラブか期間を変えると、ほかの練習が見つかります。
          </EmptyState>
        ) : (
          <EmptyState title="まだ練習の記録がありません" action={<Button asChild variant="ball"><Link to="/measure">計測をはじめる</Link></Button>}>
            計測した練習が、ここに日付順で並びます。
          </EmptyState>
        )
      ) : (
        <div className="grid items-start gap-8 lg:grid-cols-[1.2fr_1fr]">
          <Trend sessions={sessions} clubs={clubs} />
          <section aria-labelledby="list">
            <h2 id="list" className="mb-3 text-xl">
              練習の一覧
            </h2>
            <ul className="divide-y border-y">
              {sessions.map((s) => (
                <SessionItem key={s.id} session={s} clubs={clubs} />
              ))}
            </ul>
          </section>
        </div>
      )}
    </>
  )
}

function SessionItem({ session, clubs }: { session: SessionWithSwings; clubs: Club[] }) {
  const stats = sessionStats(session.swings)!
  const names = [...new Set(session.swings.map((s) => s.club_id))].map((id) => clubs.find((c) => c.id === id)?.name ?? "クラブ")
  return (
    <li>
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-3 py-3 [&::-webkit-details-marker]:hidden">
          <ChevronRight className="size-5 shrink-0 transition-transform group-open:rotate-90" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block font-bold">
              {formatDate(session.started_at)}
              <span className="ml-2 font-normal text-muted-foreground">{session.swings.length}球</span>
            </span>
            <span className="block text-sm text-muted-foreground">{names.join("、")}</span>
            {session.note && <span className="block text-sm">{session.note}</span>}
          </span>
          <span className="text-right">
            <span className="block text-xs text-muted-foreground">平均テンポ</span>
            <span className="num text-3xl">{stats.tempo.toFixed(1)}</span>
          </span>
        </summary>
        <ul className="mb-3 ml-8 grid gap-1">
          {session.swings.map((w) => (
            <li key={w.id}>
              <Link to={`/swings/${w.id}`} className="flex min-h-11 items-center gap-3 rounded-md bg-card px-3 hover:bg-accent">
                <span className="num w-12 text-muted-foreground">{formatTime(w.recorded_at)}</span>
                <span className="min-w-0 flex-1 truncate">{clubs.find((c) => c.id === w.club_id)?.name}</span>
                <span className="num text-lg">{w.tempo_ratio.toFixed(1)}</span>
                <span className="num w-20 text-right text-lg">
                  {w.estimated_speed.toFixed(1)}
                  <span className="ml-0.5 text-xs font-medium">m/s</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </li>
  )
}

const TREND_METRICS: TrendMetric[] = ["tempo_ratio", "estimated_speed", "max_rotation_rate", "duration_ms"]
const AXIS = { fontSize: 13, fill: "var(--muted-ink)", fontFamily: "var(--font-num)" }

function Trend({ sessions, clubs }: { sessions: SessionWithSwings[]; clubs: Club[] }) {
  const [metric, setMetric] = useState<TrendMetric>("tempo_ratio")
  const m = METRICS[metric]
  const data = useMemo(() => clubTrend(sessions, metric), [sessions, metric])
  const used = clubs.filter((c) => data.some((d) => c.id in d))
  return (
    <Panel aria-labelledby="trend">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 id="trend" className="text-lg">
          推移
        </h2>
        <PremiumBadge />
      </div>
      <Select value={metric} onValueChange={(v) => setMetric(v as TrendMetric)}>
        <SelectTrigger className="w-full sm:w-64" aria-label="グラフにする項目">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {TREND_METRICS.map((k) => (
            <SelectItem key={k} value={k}>
              {METRICS[k].label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="mt-3 text-sm text-muted-foreground">練習ごとの平均（{metric === "tempo_ratio" ? "振り下ろしを1とした比" : m.unit}）</p>
      <ResponsiveContainer width="100%" height={260}>
        <LineChart data={data} margin={{ top: 12, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis dataKey="date" tickFormatter={formatShortDate} tick={AXIS} tickLine={false} axisLine={{ stroke: "var(--line)" }} minTickGap={16} />
          <YAxis
            width={48} tick={AXIS} tickLine={false} axisLine={false} tickCount={5} domain={["auto", "auto"]}
            tickFormatter={(v: number) => formatMetric(metric, v)}
          />
          <Tooltip
            isAnimationActive={false}
            labelFormatter={(v) => formatDate(String(v))}
            formatter={(v, name) => [`${formatMetric(metric, Number(v))} ${m.unit}`, name]}
            contentStyle={{ borderRadius: 8, borderColor: "var(--input)" }}
            itemStyle={{ color: "var(--foreground)" }}
          />
          {used.map((c) => (
            <Line
              key={c.id} dataKey={c.id} name={c.name} stroke={clubColor(clubs, c.id)} strokeWidth={2.5} connectNulls type="linear"
              isAnimationActive={false} dot={{ r: 4, fill: clubColor(clubs, c.id), stroke: "var(--card)", strokeWidth: 2 }} activeDot={{ r: 6 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <Legend items={used.map((c) => ({ name: c.name, color: clubColor(clubs, c.id) }))} />
        <MetricHelp metric={metric} />
      </div>
    </Panel>
  )
}
