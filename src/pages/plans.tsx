import { PageHeader } from "@/components/common"
import { PriceList } from "@/components/price-list"

export function PlansPage() {
  return (
    <>
      <PageHeader title="プラン" />
      <p className="mb-6 rounded-lg bg-turf-soft p-4">
        料金は予定で、変わることがあります。デモではProの機能もすべて試せて、支払いは発生しません。
      </p>
      <h2 className="sr-only">料金</h2>
      <PriceList />
    </>
  )
}
