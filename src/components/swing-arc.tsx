import { cn } from "@/lib/utils"
import type { Handedness } from "@/types/models"

const at = (angle: number, r: number) => ({ x: Math.sin(angle) * r, y: Math.cos(angle) * r })

/**
 * 計測した1球を、正面から見た連続写真のように描く。点は等しい時間の間隔で並ぶので、
 * 点が離れているところほどクラブが速く動いている。
 */
export function StrobeArc({ angles, topIndex, handedness, className }: { angles: number[]; topIndex: number; handedness: Handedness; className?: string }) {
  const point = (a: number, i: number) => at(handedness === "left" ? -a : a, i <= topIndex ? 74 : 96)
  return (
    <svg
      viewBox="-108 -106 216 218"
      className={className}
      role="img"
      aria-label="スイングの連続図。内側の白い点が振り上げ、外側の緑の点が振り下ろしと振り抜き。点の間隔が広いほど速い。"
    >
      <circle r="96" fill="none" stroke="var(--line)" strokeWidth="1" />
      <circle r="74" fill="none" stroke="var(--line)" strokeWidth="1" />
      {angles.map((a, i) => {
        const p = point(a, i)
        const down = i > topIndex
        return (
          <line key={i} x1="0" y1="0" x2={p.x} y2={p.y} stroke="var(--turf)" strokeWidth={down ? 1.6 : 0.8} opacity={down ? 0.5 : 0.16} />
        )
      })}
      {angles.map((a, i) => {
        const p = point(a, i)
        return i > topIndex ? (
          <circle key={i} cx={p.x} cy={p.y} r="5" fill="var(--turf)" stroke="var(--background)" strokeWidth="1.5" />
        ) : (
          <circle key={i} cx={p.x} cy={p.y} r="3" fill="var(--card)" stroke="var(--turf)" strokeWidth="1.4" />
        )
      })}
      <circle r="4" fill="var(--foreground)" />
      <circle cx="0" cy="96" r="9" fill="var(--ball)" stroke="var(--foreground)" strokeWidth="2" />
    </svg>
  )
}

const SPAN = 2.1 // 真下を0としたときの弧の片側の角度
function arcPath(from: number, to: number, r: number) {
  const a = at(from, r)
  const b = at(to, r)
  return `M ${a.x} ${a.y} A ${r} ${r} 0 ${Math.abs(to - from) > Math.PI ? 1 : 0} ${to > from ? 0 : 1} ${b.x} ${b.y}`
}

/** 進み具合を、振り抜くクラブの弧で表す */
export function ProgressArc({ ratio, className, children }: { ratio: number; className?: string; children?: React.ReactNode }) {
  const end = -SPAN + SPAN * 2 * ratio
  const ball = at(end, 44)
  return (
    <div className={cn("relative", className)}>
      <svg viewBox="-54 -54 108 108" className="w-full" aria-hidden>
        <path d={arcPath(-SPAN, SPAN, 44)} fill="none" stroke="var(--line)" strokeWidth="7" strokeLinecap="round" />
        {ratio > 0 && <path d={arcPath(-SPAN, end, 44)} fill="none" stroke="var(--turf)" strokeWidth="7" strokeLinecap="round" />}
        <circle cx={ball.x} cy={ball.y} r="7" fill="var(--ball)" stroke="var(--foreground)" strokeWidth="1.8" />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  )
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-lg font-bold", className)}>
      <svg viewBox="-54 -46 108 108" className="size-8" aria-hidden>
        <path d={arcPath(-2.3, 2.3, 40)} fill="none" stroke="var(--turf)" strokeWidth="10" strokeLinecap="round" />
        <circle cx="0" cy="40" r="15" fill="var(--ball)" stroke="var(--foreground)" strokeWidth="4" />
      </svg>
      ClubSense
    </span>
  )
}

export function EmptyState({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 px-4 py-12 text-center">
      <svg viewBox="-54 -50 108 108" className="w-32" aria-hidden>
        <path d={arcPath(-2.3, 2.3, 44)} fill="none" stroke="var(--input, #8b958d)" strokeWidth="3" strokeDasharray="1 9" strokeLinecap="round" />
        <circle cx="0" cy="44" r="8" fill="var(--ball)" stroke="var(--foreground)" strokeWidth="2" />
      </svg>
      <h2 className="text-xl">{title}</h2>
      <p className="max-w-sm text-muted-foreground">{children}</p>
      {action}
    </div>
  )
}
