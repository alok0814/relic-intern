import { Plus } from "lucide-react"
import { useEffect, useState } from "react"
import { Link } from "react-router"
import { Stage } from "@/components/lp/stage"
import { TempoLab } from "@/components/lp/tempo-lab"
import { PriceList } from "@/components/price-list"
import { Logo } from "@/components/swing-arc"
import { Button } from "@/components/ui/button"
import { KIT_PRICE, PRICES, yen } from "@/lib/plans"
import { cn } from "@/lib/utils"

const FAQ = [
  ["今すぐAirPodsで測れますか？", "まだ測れません。今は、見本のデータで画面を試せるデモだけを公開しています。AirPodsとつなぐ機能は、これからiPhoneアプリとして作ります。"],
  ["何が必要になりますか？", "AirPods Pro、iPhone、グリップの端に付けるホルダーです。今はiPhone向けに作っています。"],
  ["ホルダーはどうやって手に入れますか？", `完成品のホルダーに、Pro 3か月分と診断1回分を付けたキットを、${yen(KIT_PRICE)}円で販売する予定です。販売の時期は決まっていません。`],
  ["料金はかかりますか？", `計測とその日の結果は無料にする予定です。履歴の比較、AI診断、目標の管理は、月${yen(PRICES.pro.month)}円のProで使えるようにします。デモでは、どれも無料で試せます。`],
  ["振っている途中で外れませんか？", "ホルダーの強度は、これから実際のクラブで確かめます。使うときは毎回、しっかり固定されているか、周りに人がいないかを確認してください。"],
]

const ROADMAP = [
  ["今", "デモを公開し、使ってみたい人の声を集める"],
  ["次", "実機での計測を安定させ、完成品のホルダーを試してもらう"],
  ["その次", "Proを始め、履歴の比較とAI診断を使えるようにする"],
  ["将来", "プロとのリズム比較、練習場やレッスンとの連携"],
]

function Header() {
  const [past, setPast] = useState(false)
  useEffect(() => {
    // 緑の場面を抜けたら、明るい背景に合わせる。緑のあいだは少し透かす
    // （不透明にすると、Chromium が下に重なる canvas の一部を描かないことがある）
    const update = () => setPast(document.getElementById("why")!.getBoundingClientRect().top < 64)
    update()
    addEventListener("scroll", update, { passive: true })
    return () => removeEventListener("scroll", update)
  }, [])
  return (
    <header className={cn("fixed inset-x-0 top-0 z-40 transition-colors", past ? "border-b bg-background" : "bg-[#14613a]/95 text-white [--turf:#fff]")}>
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-2 lg:px-10">
        <Link to="/lp" aria-label="ClubSense" className="flex min-h-11 items-center" onClick={() => scrollTo({ top: 0 })}>
          <Logo />
        </Link>
        {past && (
          <Button asChild variant="ball">
            <Link to="/">デモを試す</Link>
          </Button>
        )}
      </div>
    </header>
  )
}

const Phone = ({ src, alt, className }: { src: string; alt: string; className?: string }) => (
  <img src={src} alt={alt} width={375} height={812} loading="lazy" className={cn("w-full rounded-[2rem] border-[6px] border-foreground bg-background", className)} />
)

export function Component() {
  return (
    <div>
      <title>ClubSense | AirPodsで始める、ゴルフスイングの見える化</title>
      <Header />
      <main>
        <Stage />

        <section id="why" className="mx-auto max-w-7xl px-5 py-24 lg:px-10 lg:py-36">
          <h2 className="max-w-4xl text-3xl leading-snug sm:text-5xl sm:leading-snug">
            うまくなっているのか、自分では分からない。
          </h2>
          <div className="mt-8 grid max-w-4xl gap-6 text-lg sm:grid-cols-2">
            <p>弾道測定器は数万円から数百万円と、始めたばかりの人には重い買い物です。動画なら撮れますが、毎回の準備に手間がかかり、前との差を数字で比べられません。</p>
            <p>ClubSenseは、もう持っているAirPods Proを使います。買い足すのは小さなホルダーだけ。1球ごとの違いを、数字で残せるようにします。</p>
          </div>
        </section>

        <section className="border-y bg-card">
          <div className="mx-auto max-w-7xl px-5 py-20 lg:px-10 lg:py-28">
            <TempoLab />
          </div>
        </section>

        <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-24 lg:grid-cols-[1.1fr_1fr] lg:px-10 lg:py-36">
          <div className="mx-auto grid w-full max-w-xl grid-cols-2 items-start gap-4 sm:gap-8">
            <Phone src={`${import.meta.env.BASE_URL}lp/result.webp`} alt="1球ごとの結果画面。テンポと推定スイング速度が大きく表示されている" />
            <Phone src={`${import.meta.env.BASE_URL}lp/compare.webp`} alt="比較画面。2つのスイングの差が文章と数字で表示されている" className="mt-12 sm:mt-20" />
          </div>
          <div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl">比べる相手は、前の自分</h2>
            <dl className="mt-8 max-w-lg divide-y border-y text-lg">
              {[
                ["振ったら、すぐ結果", "iPhoneを操作しなくても、振り終わるとテンポと速さが大きく出ます。"],
                ["2球を重ねて見る", "インパクト推定の時刻をそろえて、グラフと3Dを並べます。"],
                ["変化を言葉で読む", "数字の差を短い文章にし、次に試すことを1つだけ伝えます。"],
              ].map(([t, d]) => (
                <div key={t} className="py-5">
                  <dt className="font-bold">{t}</dt>
                  <dd className="mt-1">{d}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="bg-turf-soft">
          <div className="mx-auto max-w-7xl px-5 py-20 lg:px-10 lg:py-28">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl">まだ確かめている途中です</h2>
            <div className="mt-10 grid gap-10 text-lg md:grid-cols-2 lg:gap-20">
              <div>
                <h3 className="text-xl">これから実機で確かめること</h3>
                <ul className="mt-3 list-disc space-y-2 pl-6">
                  <li>耳から外したAirPodsでも、データが届くか</li>
                  <li>1秒に何回、動きを読み取れるか</li>
                  <li>速いスイングを、どこまで正しく測れるか</li>
                  <li>ホルダーが、実際のクラブで外れずに使えるか</li>
                </ul>
              </div>
              <div>
                <h3 className="text-xl">表示しないこと</h3>
                <p className="mt-3">
                  飛距離、打球の方向、フェースの向きは表示しません。AirPodsのセンサーだけでは、確かな値を出せないためです。速度とインパクトの位置は、必ず「推定」と書いて見せます。
                </p>
              </div>
            </div>
          </div>
        </section>

        <section id="price" className="mx-auto max-w-7xl px-5 py-24 lg:px-10 lg:py-36">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl">測るのは無料。比べるならPro</h2>
          <p className="mt-5 mb-8 max-w-2xl text-lg">料金は予定で、変わることがあります。今はどれも販売していません。</p>
          <PriceList />
        </section>

        <section className="border-y bg-card">
          <div className="mx-auto max-w-7xl px-5 py-20 lg:px-10 lg:py-28">
            <h2 className="max-w-3xl text-3xl leading-snug sm:text-4xl sm:leading-snug lg:text-5xl lg:leading-snug">比べる相手は、いつかプロにも</h2>
            <p className="mt-5 max-w-2xl text-lg">
              将来は、テンポと回る速さの変化をプロのリズムと比べ、「誰に似ているか」を返します。体のフォームではなく、リズムの診断です。
            </p>
            <ol className="mt-10 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
              {ROADMAP.map(([when, what]) => (
                <li key={when} className="border-t-4 border-turf pt-4">
                  <h3 className="text-lg text-turf">{when}</h3>
                  <p className="mt-1">{what}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto grid max-w-7xl gap-8 px-5 py-24 lg:grid-cols-[1fr_1.6fr] lg:px-10 lg:py-32">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl">よくある質問</h2>
          <div className="divide-y border-y">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg font-bold [&::-webkit-details-marker]:hidden">
                  {q}
                  <Plus className="size-6 shrink-0 text-turf transition-transform group-open:rotate-45" aria-hidden />
                </summary>
                <p className="max-w-2xl pb-6">{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="bg-turf px-5 py-24 text-center text-white lg:py-36">
          <h2 className="text-4xl sm:text-6xl">まずは、1球振ってみる。</h2>
          <p className="mx-auto mt-5 max-w-md text-lg">登録もAirPodsもいりません。ブラウザの中で、見本のスイングを1球流せます。</p>
          <Button asChild variant="ball" size="xl" className="mt-8">
            <Link to="/measure">デモを試す</Link>
          </Button>
        </section>
      </main>
      <footer className="mx-auto max-w-7xl px-5 py-10 text-sm text-muted-foreground lg:px-10">
        <Logo className="text-foreground" />
        <p className="mt-3">AirPods、AirPods Pro、iPhoneは、Apple Inc.の商標です。ClubSenseは、Apple Inc.と提携していません。</p>
      </footer>
    </div>
  )
}
