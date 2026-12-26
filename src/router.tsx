import { createBrowserRouter, redirect } from "react-router"
import { AppLayout } from "@/components/app-layout"
import { Loading } from "@/components/common"
import { AuthPage } from "@/pages/auth"
import { ErrorPage, NotFoundPage } from "@/pages/errors"
import { GoalsPage } from "@/pages/goals"
import { HomePage } from "@/pages/home"
import { MeasurePage } from "@/pages/measure"
import { PlansPage } from "@/pages/plans"
import { SettingsPage } from "@/pages/settings"
import { WelcomePage } from "@/pages/welcome"
import { getSettings } from "@/services"

/** はじめて開いたときだけ、最初の説明へ案内する */
const requireOnboarding = async () => ((await getSettings()).onboarded ? null : redirect("/welcome"))

export const router = createBrowserRouter([
  {
    HydrateFallback: Loading,
    ErrorBoundary: ErrorPage,
    children: [
      {
        Component: AppLayout,
        children: [
          { path: "/", loader: requireOnboarding, Component: HomePage },
          // グラフを使う画面は、開いたときに読み込む
          { path: "/swings/:id", lazy: () => import("@/pages/swing-detail") },
          { path: "/history", lazy: () => import("@/pages/history") },
          { path: "/compare", lazy: () => import("@/pages/compare") },
          { path: "/goals", Component: GoalsPage },
          { path: "/settings", Component: SettingsPage },
          { path: "/plans", Component: PlansPage },
          { path: "*", Component: NotFoundPage },
        ],
      },
      { path: "/measure", loader: requireOnboarding, Component: MeasurePage },
      { path: "/lp", lazy: () => import("@/pages/lp") },
      { path: "/welcome", Component: WelcomePage },
      { path: "/login", element: <AuthPage mode="login" /> },
      { path: "/signup", element: <AuthPage mode="signup" /> },
    ],
  },
], { basename: import.meta.env.BASE_URL })
