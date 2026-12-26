import type { Plan } from "@/types/models"

export type Billing = "month" | "year"
export type PaidPlan = Exclude<Plan, "free">

/** 予定価格（円）。料金を変えるときは、ここだけを直す */
export const PRICES: Record<PaidPlan, Record<Billing, number>> = {
  pro: { month: 1980, year: 14800 },
  pro_plus: { month: 2980, year: 24800 },
}
export const KIT_PRICE = 9800
export const FACILITY_PRICE = { from: 9800, to: 29800 }
export const PLAN_LABEL: Record<Plan, string> = { free: "無料", pro: "Pro", pro_plus: "Pro+" }

export const yen = (n: number) => n.toLocaleString("ja-JP")

/** 月払いを12か月続けたときと比べて、年払いで安くなる額 */
export const yearlySaving = (plan: PaidPlan) => PRICES[plan].month * 12 - PRICES[plan].year
