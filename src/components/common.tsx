import { ArrowDownRight, ArrowUpRight, CircleHelp, Crown, FlaskConical, Minus } from "lucide-react"
import { useEffect } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { formatMetric, METRICS } from "@/lib/format"
import { PLAN_LABEL, type PaidPlan } from "@/lib/plans"
import type { TrendMetric } from "@/lib/stats"
import { cn } from "@/lib/utils"

export function DemoBadge({ className }: { className?: string }) {
  return (
    <Badge variant="outline" className={cn("border-input bg-card py-1", className)}>
      <FlaskConical aria-hidden />
      デモデータ
    </Badge>
  )
}

export function PlanBadge({ plan = "pro" }: { plan?: PaidPlan }) {
  return (
    <Badge className="bg-foreground py-1 text-white">
      <Crown aria-hidden />
      {PLAN_LABEL[plan]}
    </Badge>
  )
}

export function PageHeader({ title, badge, children }: { title: string; badge?: React.ReactNode; children?: React.ReactNode }) {
  useEffect(() => {
    document.title = `${title} | ClubSense`
  }, [title])
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl lg:text-3xl">{title}</h1>
        {badge}
      </div>
      {children}
    </div>
  )
}

export function Panel({ className, ...props }: React.ComponentProps<"section">) {
  return <section className={cn("rounded-xl border bg-card p-4 sm:p-5", className)} {...props} />
}

export function MetricHelp({ metric }: { metric: TrendMetric }) {
  const m = METRICS[metric]
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" className="-my-2 gap-1 px-2 text-sm text-turf">
          <CircleHelp aria-hidden />
          <span>
            これは何？<span className="sr-only">（{m.label}）</span>
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 max-w-[calc(100vw-2rem)] text-base" collisionPadding={16}>
        <p className="mb-1 font-bold">{m.label}</p>
        <p>{m.help}</p>
      </PopoverContent>
    </Popover>
  )
}

/** 数字と単位。単位は小さく添える */
export function MetricValue({ metric, value, className }: { metric: TrendMetric; value: number; className?: string }) {
  return (
    <span className={cn("num whitespace-nowrap", className)}>
      {formatMetric(metric, value)}
      <span className="ml-1 text-[max(0.45em,0.8rem)] font-medium tracking-normal">{METRICS[metric].unit}</span>
    </span>
  )
}

/** 前との差。良し悪しは色で決めつけず、向きを矢印と符号で示す */
export function Delta({ metric, before, after, label = "前回比" }: { metric: TrendMetric; before: number; after: number; label?: string }) {
  const m = METRICS[metric]
  const text = Number((m.toDisplay(after) - m.toDisplay(before)).toFixed(m.digits))
  const Icon = text === 0 ? Minus : text > 0 ? ArrowUpRight : ArrowDownRight
  return (
    <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
      {label}
      <Icon className="size-4" aria-hidden />
      <span className="num text-base text-foreground">
        {text > 0 ? "+" : text === 0 ? "±" : "−"}
        {Math.abs(text).toFixed(m.digits)}
      </span>
    </span>
  )
}

/** 1つだけ選ぶ、押しやすい選択肢 */
export function ChoiceGroup<T extends string>({
  legend, hideLegend, name, value, onChange, options, className,
}: {
  legend: string
  hideLegend?: boolean
  name: string
  value: T | null
  onChange: (v: T) => void
  options: { value: T; label: string; detail?: string }[]
  className?: string
}) {
  return (
    <fieldset>
      <legend className={hideLegend ? "sr-only" : "mb-2 font-bold"}>{legend}</legend>
      <div className={cn("grid gap-2", className)}>
        {options.map((o) => (
          <label
            key={o.value}
            className="flex min-h-14 items-center gap-3 rounded-lg border border-input bg-card px-4 py-2 has-checked:border-turf has-checked:bg-turf-soft has-checked:ring-1 has-checked:ring-turf has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-turf"
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="size-5 shrink-0 accent-turf outline-none"
            />
            <span className="leading-snug">
              <span className="font-bold">{o.label}</span>
              {o.detail && <span className="block text-sm text-muted-foreground">{o.detail}</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function LoadError({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <Panel role="alert" className="space-y-3">
      <p className="font-bold">記録を読み込めませんでした</p>
      <p className="text-muted-foreground">{error.message}</p>
      <Button variant="outline" onClick={retry}>
        もう一度読み込む
      </Button>
    </Panel>
  )
}
export const Loading = () => (
  <p role="status" className="py-16 text-center text-muted-foreground">
    読み込んでいます
  </p>
)
