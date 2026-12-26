import { BluetoothSearching, CircleAlert, FlaskConical, Hand, LoaderCircle, Play, Save, Undo2, X } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { useBlocker, useNavigate } from "react-router"
import { toast } from "sonner"
import { ChoiceGroup, DemoBadge, Loading, LoadError, MetricValue } from "@/components/common"
import { StrobeArc } from "@/components/swing-arc"
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useAsync } from "@/hooks/use-async"
import { useMeasurement, type FailureReason } from "@/hooks/use-measurement"
import { nextStep } from "@/lib/compare"
import { formatMetric } from "@/lib/format"
import { analyzeSwing } from "@/lib/swing-analysis"
import type { DemoScenario } from "@/sensors"
import { getProfile, getSettings, listClubs, saveSession, updateSettings } from "@/services"
import type { Club, Profile, SwingDraft } from "@/types/models"

const SCENARIOS: Record<DemoScenario, string> = {
  normal: "正常に計測できる",
  connect_fail: "AirPodsにつながらない",
  lost: "計測中に接続が切れる",
  sparse: "データが足りない",
}
const FAILURES: Record<FailureReason, { title: string; body: string }> = {
  lost: { title: "接続が切れました", body: "iPhoneをクラブの近くに置き、AirPodsの電池残量を確かめてから、もう一度つないでください。" },
  insufficient_data: { title: "データが足りませんでした", body: "動きの一部しか受け取れませんでした。iPhoneを近づけて、もう一度振ってください。" },
  no_swing: { title: "スイングを見つけられませんでした", body: "構えて一度止まり、振り上げから振り抜きまで続けて振ってください。" },
}

export function MeasurePage() {
  const { data, error, reload } = useAsync(async () => {
    const [clubs, profile, settings] = await Promise.all([listClubs(), getProfile(), getSettings()])
    return { clubs, profile, settings }
  })
  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <title>計測 | ClubSense</title>
      {error ? <LoadError error={error} retry={reload} /> : data ? <Measure {...data} /> : <Loading />}
    </div>
  )
}

function Measure({ clubs, profile, settings }: { clubs: Club[]; profile: Profile; settings: { default_club_id: string | null; demo_sample_rate_hz: number } }) {
  const navigate = useNavigate()
  const m = useMeasurement({ handedness: profile.handedness, demoSampleRateHz: settings.demo_sample_rate_hz })
  const { phase, drafts } = m
  const [clubId, setClubId] = useState(clubs.find((c) => c.id === settings.default_club_id)?.id ?? clubs[0]?.id ?? null)
  const [saving, setSaving] = useState(false)
  const leaving = useRef(false)
  const blocker = useBlocker(() => drafts.length > 0 && !leaving.current)
  const heading = useRef<HTMLHeadingElement>(null)

  // 段階が変わったら見出しへフォーカスし、読み上げでも進行が分かるようにする
  useEffect(() => heading.current?.focus(), [phase.name])
  useEffect(() => {
    if (drafts.length === 0) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [drafts.length])

  const save = async () => {
    setSaving(true)
    try {
      const count = drafts.length
      await saveSession(drafts)
      leaving.current = true
      toast.success(`${count}球を保存しました`)
      navigate("/history")
    } catch (e) {
      setSaving(false)
      blocker.reset?.()
      toast.error((e as Error).message)
    }
  }
  const start = () => {
    const club = clubs.find((c) => c.id === clubId)
    if (!club) return
    void updateSettings({ default_club_id: club.id })
    void m.connect(club)
  }

  const title = (text: string) => (
    <h1 ref={heading} tabIndex={-1} className="text-3xl outline-none">
      {text}
    </h1>
  )
  const saveButton = drafts.length > 0 && (
    <Button variant="outline" size="lg" className="w-full border-input" onClick={save} disabled={saving}>
      <Save aria-hidden />
      練習を終えて保存（{drafts.length}球）
    </Button>
  )

  return (
    <>
      <div className="flex items-center justify-between">
        <Button variant="ghost" className="-ml-3" onClick={() => navigate("/")}>
          <X aria-hidden />
          閉じる
        </Button>
        <DemoBadge />
      </div>

      {phase.name === "select" && (
        <Stage
          actions={
            <>
              <Button variant="ball" size="xl" className="w-full" onClick={start} disabled={!clubId}>
                AirPodsにつなぐ
              </Button>
              {saveButton}
            </>
          }
        >
          {title("使うクラブを選ぶ")}
          <ChoiceGroup
            legend="クラブ" hideLegend name="club" value={clubId} onChange={setClubId} className="mt-5"
            options={clubs.map((c) => ({ value: c.id, label: c.name, detail: `長さ ${c.length_cm} cm` }))}
          />
          <p className="mt-5 flex gap-2 rounded-lg border border-foreground bg-card p-3 font-bold">
            <CircleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
            ホルダーが確実に固定されているか、周囲に人がいないかを確認してください
          </p>
        </Stage>
      )}

      {phase.name === "connecting" && (
        <Stage center>
          <BluetoothSearching className="size-20 text-turf motion-safe:animate-pulse" aria-hidden />
          {title("AirPodsを探しています")}
          <p>iPhoneをクラブの近くに置いてください。</p>
        </Stage>
      )}

      {phase.name === "connect_error" && (
        <Stage
          center
          actions={
            <>
              <Button variant="ball" size="xl" className="w-full" onClick={m.next}>
                もう一度つなぐ
              </Button>
              <Button variant="ghost" onClick={m.backToSelect}>
                クラブの選択に戻る
              </Button>
            </>
          }
        >
          <CircleAlert className="size-20" aria-hidden />
          {title("AirPodsにつながりません")}
          <ul className="list-disc space-y-1 pl-5 text-left">
            <li>iPhoneの設定でBluetoothがオンになっているか</li>
            <li>AirPodsがケースから出ているか</li>
            <li>ほかの端末につながっていないか</li>
          </ul>
        </Stage>
      )}

      {phase.name === "calibrating" && (
        <Stage center>
          <Hand className="size-20 text-turf" aria-hidden />
          {title("構えて、そのまま止まる")}
          <p className="text-xl" role="status">
            {phase.moving ? "まだ少し動いています。クラブをボールの後ろで止めてください。" : "構えの向きを覚えています"}
          </p>
          <LoaderCircle className="size-8 text-turf motion-safe:animate-spin" aria-hidden />
        </Stage>
      )}

      {phase.name === "measuring" && (
        <Stage
          center
          actions={
            m.playDemoSwing && (
              <Button variant="ball" size="xl" className="w-full" onClick={m.playDemoSwing}>
                <Play aria-hidden />
                スイングを再現（デモ）
              </Button>
            )
          }
        >
          {title("いつでも振ってください")}
          <p className="num text-[8rem] sm:text-[10rem]" aria-hidden>
            {formatMetric("max_rotation_rate", m.liveRate)}
          </p>
          <p className="text-muted-foreground">いまの回転速度（度/秒）</p>
          <p>振り終わると、自動で結果を表示します。</p>
        </Stage>
      )}

      {phase.name === "result" && (
        <Stage
          actions={
            <>
              <Button variant="ball" size="xl" className="w-full" onClick={m.next}>
                もう1球振る
              </Button>
              {saveButton}
              <div className="grid grid-cols-2 gap-2">
                <Button variant="ghost" onClick={m.backToSelect}>
                  クラブを変える
                </Button>
                <Button variant="ghost" onClick={m.discardLast}>
                  <Undo2 aria-hidden />
                  この1球を消す
                </Button>
              </div>
            </>
          }
        >
          <div className="flex items-baseline justify-between">
            {title(`${drafts.length}球目`)}
            <span className="text-muted-foreground">{m.club?.name}</span>
          </div>
          <Result draft={phase.draft} lengthCm={m.club!.length_cm} />
        </Stage>
      )}

      {phase.name === "failed" && (
        <Stage
          center
          actions={
            <>
              <Button variant="ball" size="xl" className="w-full" onClick={m.next}>
                {phase.reason === "lost" ? "もう一度つなぐ" : "もう一度振る"}
              </Button>
              {saveButton}
            </>
          }
        >
          <CircleAlert className="size-20" aria-hidden />
          {title(FAILURES[phase.reason].title)}
          <p>{FAILURES[phase.reason].body}</p>
          {drafts.length > 0 && <p className="text-muted-foreground">ここまでの{drafts.length}球は残っています。</p>}
        </Stage>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2 border-t pt-3 text-sm">
        <span id="scenario" className="flex items-center gap-1">
          <FlaskConical className="size-4" aria-hidden />
          デモで試す状態
        </span>
        <Select value={m.scenario} onValueChange={(v) => m.setScenario(v as DemoScenario)}>
          <SelectTrigger aria-labelledby="scenario" className="flex-1">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(SCENARIOS).map(([k, label]) => (
              <SelectItem key={k} value={k}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <AlertDialog open={blocker.state === "blocked"}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>保存していないスイングが{drafts.length}球あります</AlertDialogTitle>
            <AlertDialogDescription className="text-base">このまま閉じると、この練習の記録は残りません。</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button variant="ghost" onClick={() => blocker.proceed?.()}>
              保存せずに閉じる
            </Button>
            <Button variant="outline" onClick={() => blocker.reset?.()}>
              練習を続ける
            </Button>
            <Button onClick={save} disabled={saving}>
              保存する
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function Stage({ center, actions, children }: { center?: boolean; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      <div className={center ? "flex flex-1 flex-col items-center justify-center gap-4 py-6 text-center" : "flex-1 py-5"}>{children}</div>
      {actions && <div className="grid gap-2">{actions}</div>}
    </>
  )
}

function Result({ draft, lengthCm }: { draft: SwingDraft; lengthCm: number }) {
  const a = analyzeSwing(draft.samples, lengthCm)
  const shown = a.ok ? draft.samples.map((s, i) => ({ t: s.timestamp, angle: a.angles[i] })).filter((x) => x.t >= a.events.start && x.t <= a.events.end) : []
  return (
    <>
      <div className="mt-3 grid grid-cols-[1fr_auto] items-center gap-2">
        <div>
          <p className="font-bold">テンポ</p>
          <MetricValue metric="tempo_ratio" value={draft.tempo_ratio} className="text-8xl" />
        </div>
        {a.ok && <StrobeArc handedness={a.handedness} angles={shown.map((x) => x.angle)} topIndex={shown.filter((x) => x.t <= a.events.top).length - 1} className="w-36 sm:w-44" />}
      </div>
      <p className="mt-4 font-bold">推定スイング速度</p>
      <MetricValue metric="estimated_speed" value={draft.estimated_speed} className="text-7xl" />
      <p className="mt-4 rounded-lg bg-turf-soft p-3">{nextStep(draft.tempo_ratio)}</p>
    </>
  )
}
