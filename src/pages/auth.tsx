import { Link, useNavigate } from "react-router"
import { Logo } from "@/components/swing-arc"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

/** 見た目だけの画面。入力内容はどこにも送らず、保存もしない */
export function AuthPage({ mode }: { mode: "login" | "signup" }) {
  const navigate = useNavigate()
  const login = mode === "login"
  const title = login ? "ログイン" : "新規登録"
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-5 py-8">
      <title>{`${title} | ClubSense`}</title>
      <Link to="/" aria-label="ClubSense ホーム" className="flex min-h-11 items-center self-start">
        <Logo />
      </Link>
      <h1 className="text-3xl">{title}</h1>
      <p className="rounded-lg bg-turf-soft p-3">デモ版です。何も入力しなくてもホームへ進めます。入力した内容は保存されません。</p>
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          navigate("/")
        }}
      >
        {!login && (
          <div className="grid gap-2">
            <Label htmlFor="name" className="text-base">表示名</Label>
            <Input id="name" autoComplete="nickname" className="text-base md:text-base" />
          </div>
        )}
        <div className="grid gap-2">
          <Label htmlFor="email" className="text-base">メールアドレス</Label>
          <Input id="email" type="email" autoComplete="email" className="text-base md:text-base" />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="password" className="text-base">パスワード</Label>
          <Input id="password" type="password" autoComplete={login ? "current-password" : "new-password"} className="text-base md:text-base" />
        </div>
        <Button type="submit" size="lg">{login ? "ログイン" : "登録する"}</Button>
      </form>
      <Link to={login ? "/signup" : "/login"} className="flex min-h-11 items-center self-center text-turf underline underline-offset-4">
        {login ? "はじめての方は新規登録" : "登録済みの方はログイン"}
      </Link>
    </main>
  )
}
