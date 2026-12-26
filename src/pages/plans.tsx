import { Check } from "lucide-react"
import { PageHeader, Panel, PremiumBadge } from "@/components/common"

const FREE = ["スイングの計測", "スイングの詳細（グラフと3D）", "直近の履歴"]
const PREMIUM = ["無料プランのすべて", "履歴の比較と推移グラフ", "フォームのAI診断", "目標の管理"]

const Features = ({ items }: { items: string[] }) => (
  <ul className="mt-4 space-y-2">
    {items.map((i) => (
      <li key={i} className="flex gap-2">
        <Check className="mt-1 size-5 shrink-0 text-turf" aria-hidden />
        {i}
      </li>
    ))}
  </ul>
)

export function PlansPage() {
  return (
    <>
      <PageHeader title="プラン" />
      <p className="mb-6 rounded-lg bg-turf-soft p-4">
        デモ版では、プレミアムの機能もすべて試せます。料金は仮のもので、支払いは発生しません。
      </p>
      <div className="grid gap-4 md:max-w-3xl md:grid-cols-2">
        <Panel>
          <h2 className="text-lg">無料</h2>
          <p className="mt-2">
            <span className="num text-5xl">0</span> 円
          </p>
          <Features items={FREE} />
        </Panel>
        <Panel className="border-2 border-turf">
          <div className="flex items-center gap-3">
            <h2 className="sr-only">プレミアム</h2>
            <PremiumBadge />
          </div>
          <p className="mt-2">
            月額 <span className="num text-5xl">480</span> 円（仮）
          </p>
          <Features items={PREMIUM} />
        </Panel>
      </div>
    </>
  )
}
