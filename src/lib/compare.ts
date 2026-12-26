import type { Swing } from "@/types/models"

export const TEMPO_GUIDE = 3
const TEMPO_STEP = 0.15
const SPEED_STEP = 0.8

/** before → after の変化を、初心者向けの文章と次の一歩にまとめる */
export function compareSwings(before: Swing, after: Swing): { summary: string[]; next: string } {
  const summary: string[] = []
  const sameClub = before.club_id === after.club_id
  const tempoDiff = after.tempo_ratio - before.tempo_ratio
  const closer = Math.abs(after.tempo_ratio - TEMPO_GUIDE) < Math.abs(before.tempo_ratio - TEMPO_GUIDE)

  if (Math.abs(tempoDiff) >= TEMPO_STEP) {
    if (closer) summary.push(`テンポが目安の${TEMPO_GUIDE.toFixed(1)}に近づいています。`)
    else if (tempoDiff < 0) summary.push("今回は、振り上げから振り下ろしへの切り替えが早めでした。")
    else summary.push("今回は、振り上げにゆったり時間を使っていました。")
  }
  if (!sameClub) {
    summary.push("クラブが違うため、速さの差は長さの影響も受けます。テンポの違いを中心に見てください。")
  } else {
    const speedDiff = after.estimated_speed - before.estimated_speed
    if (speedDiff >= SPEED_STEP) summary.push(`推定スイング速度は${speedDiff.toFixed(1)}\u00a0m/s速くなりました。`)
    else if (speedDiff <= -SPEED_STEP) summary.push(`推定スイング速度は${(-speedDiff).toFixed(1)}\u00a0m/sゆっくりになりました。`)
  }
  if (summary.length === 0) summary.push("2つのスイングはほとんど同じ動きです。")
  return { summary, next: nextStep(after.tempo_ratio) }
}

/** テンポから、次に試すことを1つだけ選ぶ */
export function nextStep(tempo: number) {
  if (tempo < TEMPO_GUIDE - 0.3) return "次は「いーち、にー」と数えながら、ゆっくり振り上げてみましょう。"
  if (tempo > TEMPO_GUIDE + 0.3) return "次は、振り上げたら止まらずに、そのまま振り下ろしてみましょう。"
  return "次は同じリズムのまま3球続けて振り、テンポがそろうか見てみましょう。"
}
