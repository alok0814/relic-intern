import { ChevronRight, Pencil, Plus, Trash2 } from "lucide-react"
import { useState } from "react"
import { Link } from "react-router"
import { toast } from "sonner"
import { ChoiceGroup, Loading, LoadError, PageHeader, Panel } from "@/components/common"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useAsync } from "@/hooks/use-async"
import { PLAN_LABEL } from "@/lib/plans"
import { CLUB_TYPE_LABEL } from "@/lib/format"
import { deleteAllRecords, deleteClub, getProfile, getSettings, listClubs, restoreDemoData, saveClub, updateProfile, updateSettings } from "@/services"
import type { Club, ClubType, Profile } from "@/types/models"

export function SettingsPage() {
  const { data, error, reload } = useAsync(async () => {
    const [profile, clubs, settings] = await Promise.all([getProfile(), listClubs(), getSettings()])
    return { profile, clubs, settings }
  })
  if (error) return <LoadError error={error} retry={reload} />
  if (!data) return <Loading />
  const { profile, clubs, settings } = data

  /** 保存して読み直し、結果を知らせる */
  const run = async (action: () => Promise<unknown>, message: string) => {
    try {
      await action()
      reload()
      toast.success(message)
      return true
    } catch (e) {
      toast.error((e as Error).message)
      return false
    }
  }

  return (
    <>
      <PageHeader title="設定" />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="grid gap-6">
          <ProfileForm profile={profile} onSave={(p) => run(() => updateProfile(p), "プロフィールを保存しました")} />
          <Panel>
            <h2 className="mb-1 text-lg">プランとアカウント</h2>
            <ul className="divide-y">
              {[
                ["/plans", `プラン（今は${PLAN_LABEL[profile.plan]}）`],
                ["/login", "ログイン"],
                ["/welcome", "はじめの説明をもう一度見る"],
                ["/lp", "ClubSenseの紹介ページ"],
              ].map(([to, label]) => (
                <li key={to}>
                  <Link to={to} className="flex min-h-12 items-center justify-between hover:text-turf">
                    {label}
                    <ChevronRight className="size-5" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
        <div className="grid gap-6">
          <Clubs clubs={clubs} run={run} />
          <Panel>
            <h2 className="text-lg">デモの計測頻度</h2>
            <p id="rate" className="mb-3 text-sm text-muted-foreground">
              1秒あたりに受け取るデータの数です。実際のAirPodsで取れる頻度は、まだ確認できていません。
            </p>
            <Select
              value={String(settings.demo_sample_rate_hz)}
              onValueChange={(v) => void run(() => updateSettings({ demo_sample_rate_hz: Number(v) }), "計測頻度を変更しました")}
            >
              <SelectTrigger className="w-full" aria-label="デモの計測頻度" aria-describedby="rate">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[25, 50, 100].map((v) => (
                  <SelectItem key={v} value={String(v)}>
                    1秒に{v}回{v === 25 && "（初期値）"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Panel>
          <Panel>
            <h2 className="text-lg">記録の削除</h2>
            <p className="mb-3 text-sm text-muted-foreground">記録はこの端末のブラウザにだけ保存されています。</p>
            <div className="flex flex-wrap gap-2">
              <Confirm
                trigger="記録をすべて削除" destructive title="練習の記録をすべて削除しますか"
                body="練習、スイング、メモ、目標が消えます。元には戻せません。クラブとプロフィールは残ります。"
                action="すべて削除" onConfirm={() => void run(deleteAllRecords, "記録をすべて削除しました")}
              />
              <Confirm
                trigger="デモデータに戻す" title="デモデータに戻しますか" body="今ある練習と目標は消え、最初に入っていたデモの記録に置き換わります。"
                action="デモデータに戻す" onConfirm={() => void run(restoreDemoData, "デモデータに戻しました")}
              />
            </div>
          </Panel>
        </div>
      </div>
    </>
  )
}

function ProfileForm({ profile, onSave }: { profile: Profile; onSave: (p: Pick<Profile, "display_name" | "handedness">) => void }) {
  const [name, setName] = useState(profile.display_name)
  const [hand, setHand] = useState(profile.handedness)
  return (
    <Panel>
      <form
        className="grid gap-5"
        onSubmit={(e) => {
          e.preventDefault()
          onSave({ display_name: name.trim(), handedness: hand })
        }}
      >
        <h2 className="text-lg">プロフィール</h2>
        <div className="grid gap-2">
          <Label htmlFor="name" className="text-base">表示名</Label>
          <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required pattern=".*\S.*" title="1文字以上入力してください" maxLength={30} autoComplete="nickname" className="text-base md:text-base" />
        </div>
        <ChoiceGroup
          legend="打ち方" name="hand" value={hand} onChange={setHand} className="grid-cols-2"
          options={[{ value: "right", label: "右打ち" }, { value: "left", label: "左打ち" }]}
        />
        <Button type="submit" className="justify-self-start" disabled={name === profile.display_name && hand === profile.handedness}>
          プロフィールを保存
        </Button>
      </form>
    </Panel>
  )
}

type ClubDraft = { id?: string; name: string; type: ClubType; length_cm: string }

function Clubs({ clubs, run }: { clubs: Club[]; run: (a: () => Promise<unknown>, m: string) => Promise<boolean> }) {
  const [draft, setDraft] = useState<ClubDraft | null>(null)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (draft && (await run(() => saveClub({ ...draft, name: draft.name.trim(), length_cm: Number(draft.length_cm) }), "クラブを保存しました"))) setDraft(null)
  }
  return (
    <Panel>
      <h2 className="mb-1 text-lg">クラブ</h2>
      <ul className="divide-y">
        {clubs.map((c) => (
          <li key={c.id} className="flex items-center py-1">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold">{c.name}</span>
              <span className="text-sm text-muted-foreground">
                {CLUB_TYPE_LABEL[c.type]}　{c.length_cm} cm
              </span>
            </span>
            <Button variant="ghost" size="icon" aria-label={`${c.name}を編集`} onClick={() => setDraft({ ...c, length_cm: String(c.length_cm) })}>
              <Pencil aria-hidden />
            </Button>
            <Button variant="ghost" size="icon" aria-label={`${c.name}を削除`} onClick={() => void run(() => deleteClub(c.id), "クラブを削除しました")}>
              <Trash2 aria-hidden />
            </Button>
          </li>
        ))}
      </ul>
      <Button variant="outline" className="mt-3" onClick={() => setDraft({ name: "", type: "iron", length_cm: "95" })}>
        <Plus aria-hidden />
        クラブを追加
      </Button>
      <Dialog open={draft !== null} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent>
          {draft && (
            <form onSubmit={submit} className="grid gap-5">
              <DialogHeader>
                <DialogTitle>{draft.id ? "クラブを編集" : "クラブを追加"}</DialogTitle>
                <DialogDescription className="text-base">長さは、これから測るスイングの速度の推定に使います。</DialogDescription>
              </DialogHeader>
              <div className="grid gap-2">
                <Label htmlFor="club-name" className="text-base">名前</Label>
                <Input id="club-name" required pattern=".*\S.*" title="1文字以上入力してください" maxLength={30} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="例：9番アイアン" className="text-base md:text-base" />
              </div>
              <div className="grid gap-2">
                <Label id="club-type" className="text-base">種類</Label>
                <Select value={draft.type} onValueChange={(v) => setDraft({ ...draft, type: v as ClubType })}>
                  <SelectTrigger className="w-full" aria-labelledby="club-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(CLUB_TYPE_LABEL).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="club-length" className="text-base">長さ（cm）</Label>
                <Input id="club-length" type="number" inputMode="decimal" required min={50} max={130} step={0.5} value={draft.length_cm} onChange={(e) => setDraft({ ...draft, length_cm: e.target.value })} className="text-base md:text-base" />
              </div>
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setDraft(null)}>キャンセル</Button>
                <Button type="submit">クラブを保存</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </Panel>
  )
}

function Confirm({ trigger, title, body, action, destructive, onConfirm }: { trigger: string; title: string; body: string; action: string; destructive?: boolean; onConfirm: () => void }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" className={destructive ? "border-destructive text-destructive hover:text-destructive" : ""}>
          {trigger}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription className="text-base">{body}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>キャンセル</AlertDialogCancel>
          <AlertDialogAction className={destructive ? "bg-destructive hover:bg-destructive/90" : ""} onClick={onConfirm}>
            {action}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
