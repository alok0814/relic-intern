import type { SwingEvents } from "./swing-analysis"

const clamp = (n: number) => Math.min(1, Math.max(0, n))

/** 区間が画面に入り始めてから、上端に着くまで */
export const enterProgress = (top: number, viewport: number) => clamp(1 - top / viewport)

/** 中身を固定表示しているあいだの進み具合 */
export function pinnedProgress(top: number, height: number, viewport: number) {
  const room = height - viewport
  return room > 0 ? clamp(-top / room) : top < 0 ? 1 : 0
}

/** 全体の進みのうち from〜to を 0〜1 に引き延ばす */
export const segment = (p: number, from: number, to: number) => clamp((p - from) / (to - from))

export const smooth = (t: number) => t * t * (3 - 2 * t)

const TOP_AT = 0.4
const IMPACT_AT = 0.75

/** 一瞬で終わる振り下ろしも追えるように、節目ごとにスクロール量を割り当てる */
export function swingTime(p: number, e: SwingEvents) {
  if (p < TOP_AT) return e.start + (e.top - e.start) * (p / TOP_AT)
  if (p < IMPACT_AT) return e.top + (e.impact - e.top) * segment(p, TOP_AT, IMPACT_AT)
  return e.impact + (e.end - e.impact) * segment(p, IMPACT_AT, 1)
}
