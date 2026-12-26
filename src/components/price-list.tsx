import { Check } from "lucide-react"
import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import { FACILITY_PRICE, KIT_PRICE, PLAN_LABEL, PRICES, yearlySaving, yen, type Billing, type PaidPlan } from "@/lib/plans"
import { cn } from "@/lib/utils"

const Amount = ({ children, prefix, small }: { children: React.ReactNode; prefix?: string; small?: boolean }) => (
  <p className={small ? "text-balance" : "whitespace-nowrap"}>
    {prefix}
    <span className={cn("num", prefix ? "mx-1" : "mr-1", small ? "text-3xl [word-break:keep-all] xl:text-4xl" : "text-4xl sm:text-5xl")}>{children}</span>
    円
  </p>
)

function Row({ name, note, price, items, soon, main }: {
  name: string; note: string; price: React.ReactNode; items: string[]; soon?: boolean; main?: boolean
}) {
  return (
    <li className={cn("grid gap-x-8 gap-y-4 p-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1.1fr)_minmax(0,1.3fr)] lg:items-center", main && "bg-turf-soft")}>
      <div>
        <h3 className="flex flex-wrap items-center gap-2 text-xl">
          {name}
          {soon && <Badge variant="outline" className="border-foreground py-1">将来の予定</Badge>}
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">{note}</p>
      </div>
      <div>{price}</div>
      <ul className="space-y-1">
        {items.map((i) => (
          <li key={i} className="flex gap-2">
            <Check className="mt-1 size-5 shrink-0 text-turf" aria-hidden />
            {i}
          </li>
        ))}
      </ul>
    </li>
  )
}

/** 料金の一覧。紹介ページとプラン画面で同じものを使う */
export function PriceList() {
  const [billing, setBilling] = useState<Billing>("month")
  const paid = (plan: PaidPlan) => (
    <>
      <Amount prefix={billing === "month" ? "月" : "年"}>{yen(PRICES[plan][billing])}</Amount>
      <p className="mt-1 text-sm text-muted-foreground">
        {billing === "month" ? `年払いは${yen(PRICES[plan].year)}円` : `月払いを12か月続けるより${yen(yearlySaving(plan))}円安い`}
      </p>
    </>
  )
  return (
    <div>
      <fieldset className="mb-4 inline-flex rounded-lg border border-input bg-card p-1">
        <legend className="sr-only">支払い方</legend>
        {([["month", "月払い"], ["year", "年払い"]] as const).map(([value, label]) => (
          <label
            key={value}
            className="flex min-h-11 cursor-pointer items-center rounded-md px-5 font-bold has-checked:bg-turf has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-turf"
          >
            <input type="radio" name="billing" value={value} checked={billing === value} onChange={() => setBilling(value)} className="sr-only" />
            {label}
          </label>
        ))}
      </fieldset>
      <ul className="divide-y overflow-hidden rounded-xl border bg-card">
        <Row name={PLAN_LABEL.free} note="まず試したい人に" price={<Amount>0</Amount>} items={["スイングの計測", "その日の結果"]} />
        <Row
          name="ホルダーキット" note="道具をそろえて始めたい人に"
          price={<><Amount>{yen(KIT_PRICE)}</Amount><p className="mt-1 text-sm text-muted-foreground">買い切り</p></>}
          items={["完成品のホルダー", "Proを3か月分", "診断を1回分"]}
        />
        <Row main name={PLAN_LABEL.pro} note="前の自分と比べて練習したい人に" price={paid("pro")} items={["履歴の比較と推移グラフ", "スイングのAI診断", "目標の管理"]} />
        <Row soon name={PLAN_LABEL.pro_plus} note="プロのリズムとも比べたい人に" price={paid("pro_plus")} items={["プロとのリズム比較", "誰に似ているかのリズム診断", "限定パック"]} />
        <Row
          soon name="練習場・スクール向け" note="インドア施設やレッスンに"
          price={<Amount prefix="月" small>{yen(FACILITY_PRICE.from)}〜<wbr />{yen(FACILITY_PRICE.to)}</Amount>}
          items={["生徒の変化を数字で見せる", "レッスンとの連携"]}
        />
      </ul>
    </div>
  )
}
