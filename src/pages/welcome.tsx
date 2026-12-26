import { CircleAlert } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router"
import { ChoiceGroup, Loading, LoadError } from "@/components/common"
import { Logo, StrobeArc } from "@/components/swing-arc"
import { Button } from "@/components/ui/button"
import { useAsync } from "@/hooks/use-async"
import { generateSwing } from "@/lib/mock-swing"
import { analyzeSwing } from "@/lib/swing-analysis"
import { getProfile, listClubs, updateProfile, updateSettings } from "@/services"
import type { Handedness } from "@/types/models"

const SAMPLE = (() => {
  const samples = generateSwing({ sampleRateHz: 40, backswingMs: 900, downswingMs: 300, peakRate: 28, handedness: "right", seed: 2 })
  const a = analyzeSwing(samples, 114)
  if (!a.ok) return null
  const shown = samples.map((s, i) => ({ t: s.timestamp, angle: a.angles[i] })).filter((x) => x.t >= a.events.start && x.t <= a.events.end)
  return { handedness: a.handedness, angles: shown.map((x) => x.angle), topIndex: shown.filter((x) => x.t <= a.events.top).length - 1 }
})()

export function WelcomePage() {
  const navigate = useNavigate()
  const { data, error, reload } = useAsync(async () => ({ clubs: await listClubs(), profile: await getProfile() }))
  const [step, setStep] = useState(0)
  const [hand, setHand] = useState<Handedness | null>(null)
  const [clubId, setClubId] = useState<string | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [step])

  if (error) return <LoadError error={error} retry={reload} />
  if (!data) return <Loading />
  const handedness = hand ?? data.profile.handedness
  const club = clubId ?? data.clubs[0]?.id ?? null

  const finish = async () => {
    await updateProfile({ handedness })
    await updateSettings({ onboarded: true, default_club_id: club })
    navigate("/")
  }
  const title = (t: React.ReactNode) => (
    <h1 ref={heading} tabIndex={-1} className="text-3xl outline-none">
      {t}
    </h1>
  )

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <title>はじめに | ClubSense</title>
      <div className="flex items-center justify-between">
        <Logo />
        <span className="text-muted-foreground">
          <span className="num text-xl text-foreground">{step + 1}</span> / 3
        </span>
      </div>

      <main className="flex-1 py-6">
        {step === 0 && (
          <>
            {SAMPLE && <StrobeArc {...SAMPLE} className="mx-auto mb-6 w-full max-w-72" />}
            {title(<><span className="inline-block">いつものAirPodsで、</span><span className="inline-block">スイングが見える</span></>)}
            <p className="mt-3">
              クラブの端にAirPods Proを付けて振ると、テンポや速さを数字で確かめられます。前の自分と比べながら、少しずつフォームを整えていきましょう。
            </p>
            <p className="mt-3 text-sm text-muted-foreground">
              この版は、画面を試すためのデモです。AirPodsには接続せず、作られたデータを表示します。
            </p>
          </>
        )}
        {step === 1 && (
          <>
            {title("ホルダーを取り付ける")}
            <HolderFigure />
            <ol className="mt-5 list-decimal space-y-2 pl-6 marker:font-bold">
              <li>片方のAirPodsをホルダーに入れ、ふたを閉めます。</li>
              <li>グリップの端にホルダーを奥まで差し込みます。</li>
              <li>クラブを軽く振り、ぐらつかないか確かめます。</li>
            </ol>
            <p className="mt-5 flex gap-2 rounded-lg border-2 border-foreground bg-card p-4 font-bold">
              <CircleAlert className="mt-0.5 size-6 shrink-0" aria-hidden />
              ホルダーが確実に固定されているか、周囲に人がいないかを確認してください
            </p>
          </>
        )}
        {step === 2 && (
          <div className="space-y-6">
            {title("利き手とクラブを選ぶ")}
            <ChoiceGroup
              legend="打ち方" name="hand" value={handedness} onChange={setHand} className="grid-cols-2"
              options={[{ value: "right", label: "右打ち" }, { value: "left", label: "左打ち" }]}
            />
            <ChoiceGroup legend="よく使うクラブ" name="club" value={club} onChange={setClubId} options={data.clubs.map((c) => ({ value: c.id, label: c.name }))} />
            <p className="text-sm text-muted-foreground">どちらも、あとから設定で変えられます。</p>
          </div>
        )}
      </main>

      <div className="grid gap-2">
        <Button size="lg" onClick={() => (step < 2 ? setStep(step + 1) : void finish())}>
          {step < 2 ? "次へ" : "ClubSenseをはじめる"}
        </Button>
        {step > 0 && (
          <Button variant="ghost" onClick={() => setStep(step - 1)}>
            戻る
          </Button>
        )}
      </div>
    </div>
  )
}

function HolderFigure() {
  return (
    <svg viewBox="0 0 320 130" className="mt-5 w-full rounded-lg bg-turf-soft" role="img" aria-label="グリップの端に、AirPodsを入れたホルダーを差し込む図">
      <rect x="0" y="58" width="60" height="8" fill="#8b958d" />
      <path d="M56 52 L190 46 V78 L56 72 Z" fill="var(--foreground)" />
      <rect x="176" y="36" width="78" height="52" rx="9" fill="var(--ball)" stroke="var(--foreground)" strokeWidth="2.5" />
      <g fill="#fff" stroke="var(--foreground)" strokeWidth="2">
        <rect x="222" y="57" width="24" height="10" rx="5" />
        <ellipse cx="216" cy="60" rx="13" ry="11" />
      </g>
      <g fontSize="13" fontWeight="700" fill="var(--foreground)" textAnchor="middle">
        <text x="122" y="104">グリップ</text>
        <text x="215" y="108">ホルダー</text>
        <text x="215" y="26">AirPods</text>
      </g>
    </svg>
  )
}
