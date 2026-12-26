import { CircleCheck, Pencil, Plus, Trash2 } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { ChoiceGroup, Loading, LoadError, PageHeader, Panel, PremiumBadge } from "@/components/common"
import { EmptyState, ProgressArc } from "@/components/swing-arc"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAsync } from "@/hooks/use-async"
import { nextStep } from "@/lib/compare"
import { formatDate, GOAL_METRICS } from "@/lib/format"
import { goalProgress, type GoalProgress } from "@/lib/goals"
import { deleteGoal, listClubs, listGoals, listSessions, saveGoal } from "@/services"
import type { Goal, GoalMetric } from "@/types/models"

type Draft = { id?: string; metric: GoalMetric; target_value: string; due_date: string }

const inDays = (n: number) => {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}
const newDraft = (): Draft => ({ metric: "tempo_ratio", target_value: String(GOAL_METRICS.tempo_ratio.initial), due_date: inDays(30) })

async function loadGoals() {
  const [goals, sessions, clubs] = await Promise.all([listGoals(), listSessions(), listClubs()])
  const items = goals.map((goal) => ({ goal, progress: goalProgress(goal, sessions, clubs) }))
  // 達成の状態は記録から決まるため、変わっていれば保存し直す
  await Promise.all(
    items
      .filter(({ goal, progress }) => progress.achieved !== (goal.status === "achieved"))
      .map(({ goal, progress }) => saveGoal({ ...goal, status: progress.achieved ? "achieved" : "active" })),
  )
  return items
}

export function GoalsPage() {
  const { data, error, reload } = useAsync(loadGoals)
  const [draft, setDraft] = useState<Draft | null>(null)
  if (error) return <LoadError error={error} retry={reload} />
  if (!data) return <Loading />

  const remove = async (goal: Goal) => {
    await deleteGoal(goal.id)
    reload()
    toast("目標を削除しました", { action: { label: "元に戻す", onClick: () => void saveGoal(goal).then(reload) } })
  }

  return (
    <>
      <PageHeader title="目標" badge={<PremiumBadge />}>
        <Button onClick={() => setDraft(newDraft())}>
          <Plus aria-hidden />
          目標を作る
        </Button>
      </PageHeader>
      {data.length === 0 ? (
        <EmptyState title="小さな目標を1つ決めましょう">「週に2回練習する」くらいの目標から始めると続けやすくなります。</EmptyState>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {data.map(({ goal, progress }) => (
            <GoalItem
              key={goal.id} goal={goal} progress={progress} onDelete={() => void remove(goal)}
              onEdit={() => setDraft({ ...goal, target_value: String(goal.target_value) })}
            />
          ))}
        </ul>
      )}
      <GoalDialog draft={draft} onChange={setDraft} onSaved={reload} />
    </>
  )
}

function message(goal: Goal, p: GoalProgress) {
  const m = GOAL_METRICS[goal.metric]
  if (p.achieved && goal.metric === "tempo_ratio") return "達成しました。次の練習でも同じテンポで振れるか、見てみましょう。"
  if (p.achieved) return "達成しました。次の目標を少しだけ上げてみませんか。"
  if (goal.metric === "weekly_sessions") return `今週はあと${goal.target_value - (p.current ?? 0)}回です。短い練習でも1回に数えます。`
  if (p.current === null) return "計測すると、ここに進み具合が表示されます。"
  if (goal.metric === "tempo_ratio") return nextStep(p.current)
  return `あと${(goal.target_value - p.current).toFixed(m.digits)} ${m.unit}です。力を入れるより、同じリズムで振り抜いてみましょう。`
}

function GoalItem({ goal, progress: p, onEdit, onDelete }: { goal: Goal; progress: GoalProgress; onEdit: () => void; onDelete: () => void }) {
  const m = GOAL_METRICS[goal.metric]
  return (
    <li>
      <Panel className="h-full">
        <div className="flex items-center gap-4">
          <ProgressArc ratio={p.ratio} className="w-28 shrink-0">
            {p.achieved ? (
              <CircleCheck className="size-9 text-turf" aria-label="達成" />
            ) : (
              <span className="num text-2xl">
                {Math.round(p.ratio * 100)}
                <span className="text-sm">%</span>
              </span>
            )}
          </ProgressArc>
          <div className="min-w-0">
            <h2 className="text-lg">{m.label}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              今 <span className="num text-3xl text-foreground">{p.current === null ? "--" : p.current.toFixed(m.digits)}</span>
              <span className="ml-2 inline-block">
                目標 <span className="num text-3xl text-foreground">{goal.target_value.toFixed(m.digits)}</span> {m.unit}
              </span>
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{formatDate(`${goal.due_date}T00:00:00`)}まで</p>
          </div>
        </div>
        <p className="mt-3">{message(goal, p)}</p>
        <div className="mt-2 -ml-3 flex">
          <Button variant="ghost" onClick={onEdit} aria-label={`${m.label}を編集`}>
            <Pencil aria-hidden />
            編集
          </Button>
          <Button variant="ghost" onClick={onDelete} aria-label={`${m.label}を削除`}>
            <Trash2 aria-hidden />
            削除
          </Button>
        </div>
      </Panel>
    </li>
  )
}

function GoalDialog({ draft, onChange, onSaved }: { draft: Draft | null; onChange: (d: Draft | null) => void; onSaved: () => void }) {
  const m = draft && GOAL_METRICS[draft.metric]
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!draft) return
    try {
      await saveGoal({ id: draft.id, metric: draft.metric, target_value: Number(draft.target_value), due_date: draft.due_date })
      onChange(null)
      onSaved()
      toast.success("目標を保存しました")
    } catch (err) {
      toast.error((err as Error).message)
    }
  }
  return (
    <Dialog open={draft !== null} onOpenChange={(open) => !open && onChange(null)}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        {draft && m && (
          <form onSubmit={submit} className="grid gap-5">
            <DialogHeader>
              <DialogTitle>{draft.id ? "目標を編集" : "目標を作る"}</DialogTitle>
              <DialogDescription className="text-base">最初の記録から、どれだけ近づいたかを表示します。</DialogDescription>
            </DialogHeader>
            <ChoiceGroup
              legend="目標にすること" name="metric" value={draft.metric}
              onChange={(metric) => onChange({ ...draft, metric, target_value: String(GOAL_METRICS[metric].initial) })}
              options={(Object.keys(GOAL_METRICS) as GoalMetric[]).map((k) => ({ value: k, label: GOAL_METRICS[k].label }))}
            />
            <div className="grid gap-2">
              <Label htmlFor="target" className="text-base">目標の値（{draft.metric === "tempo_ratio" ? "振り下ろしを1とした比" : m.unit}）</Label>
              <Input
                id="target" type="number" inputMode="decimal" required min={m.min} max={m.max} step={m.step} value={draft.target_value}
                onChange={(e) => onChange({ ...draft, target_value: e.target.value })} aria-describedby="hint"
                className="num h-14 text-3xl md:text-3xl"
              />
              <p id="hint" className="text-sm text-muted-foreground">{m.hint}</p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="due" className="text-base">いつまでに</Label>
              <Input id="due" type="date" required min={draft.id ? undefined : inDays(0)} value={draft.due_date} onChange={(e) => onChange({ ...draft, due_date: e.target.value })} className="text-base md:text-base" />
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => onChange(null)}>
                キャンセル
              </Button>
              <Button type="submit">目標を保存</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
