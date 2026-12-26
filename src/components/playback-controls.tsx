import { Pause, Play } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import type { Playback } from "@/hooks/use-playback"

const SPEEDS = [1, 0.5, 0.25]

export function PlaybackControls({ playback: p, origin }: { playback: Playback; origin: number }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <Button onClick={p.toggle} className="w-30 px-3">
        {p.playing ? <Pause aria-hidden /> : <Play aria-hidden />}
        {p.playing ? "一時停止" : "再生"}
      </Button>
      <div className="flex" role="group" aria-label="再生の速さ">
        {SPEEDS.map((s) => (
          <Button key={s} variant={p.speed === s ? "secondary" : "ghost"} aria-pressed={p.speed === s} onClick={() => p.setSpeed(s)} className="px-2.5">
            {s === 1 ? "等速" : s === 0.5 ? "1/2" : "1/4"}
          </Button>
        ))}
      </div>
      <div className="flex min-w-56 flex-1 items-center gap-4">
        <Slider value={[p.time]} min={p.from} max={p.to} step={10} onValueChange={([v]) => p.seek(v)} aria-label="再生位置" />
        <span className="num w-14 text-right text-lg">{((p.time - origin) / 1000).toFixed(2)}</span>
      </div>
    </div>
  )
}
