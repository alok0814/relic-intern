import { Crown, Flag, GitCompareArrows, History, House, Settings, Target } from "lucide-react"
import { Link, NavLink, Outlet, ScrollRestoration } from "react-router"
import { DemoBadge } from "@/components/common"
import { Logo } from "@/components/swing-arc"
import { cn } from "@/lib/utils"

const HOME = { to: "/", label: "ホーム", icon: House }
const HISTORY = { to: "/history", label: "履歴", icon: History }
const COMPARE = { to: "/compare", label: "比較", icon: GitCompareArrows }
const SETTINGS = { to: "/settings", label: "設定", icon: Settings }
const SIDEBAR = [HOME, HISTORY, COMPARE, { to: "/goals", label: "目標", icon: Target }, SETTINGS, { to: "/plans", label: "プラン", icon: Crown }]

function BottomItem({ to, label, icon: Icon }: typeof HOME) {
  return (
    <NavLink
      to={to}
      end={to === "/"}
      className={({ isActive }) =>
        cn("flex h-16 flex-col items-center justify-center gap-1 text-xs", isActive ? "font-bold text-turf" : "text-muted-foreground")
      }
    >
      {({ isActive }) => (
        <>
          <Icon className="size-6" strokeWidth={isActive ? 2.6 : 2} aria-hidden />
          <span className={cn("leading-none", isActive && "underline decoration-2 underline-offset-4")}>{label}</span>
        </>
      )}
    </NavLink>
  )
}

export function AppLayout() {
  return (
    <div className="lg:grid lg:grid-cols-[15rem_1fr]">
      <a href="#main" className="sr-only z-50 bg-card p-3 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        本文へ移動
      </a>
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 border-r bg-card p-5 lg:flex">
        <Link to="/" aria-label="ClubSense ホーム" className="flex min-h-11 items-center rounded-md">
          <Logo />
        </Link>
        <Link to="/measure" className="flex h-14 items-center justify-center gap-2 rounded-lg bg-ball font-bold hover:bg-ball/85">
          <Flag className="size-5" aria-hidden />
          計測をはじめる
        </Link>
        <nav aria-label="メイン" className="grid gap-1">
          {SIDEBAR.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              className={({ isActive }) =>
                cn("flex h-11 items-center gap-3 rounded-md px-3 hover:bg-accent", isActive && "bg-accent font-bold text-turf")
              }
            >
              <Icon className="size-5" aria-hidden />
              {label}
            </NavLink>
          ))}
        </nav>
        <DemoBadge className="mt-auto" />
      </aside>

      <div className="min-w-0">
        <header className="flex items-center justify-between px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 lg:hidden">
          <Link to="/" aria-label="ClubSense ホーム" className="flex min-h-11 items-center rounded-md">
            <Logo />
          </Link>
          <DemoBadge />
        </header>
        <main id="main" className="mx-auto max-w-6xl px-4 pt-3 pb-32 lg:px-10 lg:py-10">
          <Outlet />
        </main>
      </div>

      <nav aria-label="メイン" className="fixed inset-x-0 bottom-0 z-40 border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-5">
          <BottomItem {...HOME} />
          <BottomItem {...HISTORY} />
          <Link to="/measure" className="relative flex h-16 flex-col items-center justify-end pb-[0.7rem] text-xs font-bold">
            <span className="absolute -top-6 grid size-16 place-items-center rounded-full border-2 border-foreground bg-ball">
              <Flag className="size-7" aria-hidden />
            </span>
            <span className="leading-none">計測</span>
          </Link>
          <BottomItem {...COMPARE} />
          <BottomItem {...SETTINGS} />
        </div>
      </nav>
      <ScrollRestoration />
    </div>
  )
}
