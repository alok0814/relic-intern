import { memo } from "react"
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"

const LEFT = 48
const RIGHT = 12
const AXIS = { fontSize: 13, fill: "var(--muted-ink)", fontFamily: "var(--font-num)" }
export interface ChartEvent { time: number; label: string; row?: number }
interface ChartLine { key: string; name: string; color: string; dashed?: boolean }

interface Props {
  title: string
  unit: string
  /** time はミリ秒 */
  data: ({ time: number } & Record<string, number | null>)[]
  lines: ChartLine[]
  events: ChartEvent[]
  /** 再生位置（ミリ秒）。あれば縦線を重ねる */
  cursor?: number
}

function EventLabel({ viewBox, text, row }: { viewBox?: { x: number; y: number }; text: string; row: number }) {
  if (!viewBox) return null
  return (
    <text x={viewBox.x} y={viewBox.y - 8 - row * 17} textAnchor="middle" fontSize={13} fontWeight={700} fill="var(--foreground)">
      {text}
    </text>
  )
}

/** 再生中に描き直さないよう、グラフ本体は memo にして再生位置の線だけを上に重ねる */
const Plot = memo(function Plot({ unit, data, lines, events }: Omit<Props, "cursor" | "title">) {
  return (
    <ResponsiveContainer width="100%" height={230}>
      <LineChart data={data} margin={{ top: 44, right: RIGHT, bottom: 4, left: 0 }} accessibilityLayer>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis
          dataKey="time" type="number" domain={["dataMin", "dataMax"]} tick={AXIS} tickLine={false} axisLine={{ stroke: "var(--line)" }}
          tickFormatter={(v: number) => (v / 1000).toFixed(1)} minTickGap={24}
        />
        <YAxis width={LEFT} tick={AXIS} tickLine={false} axisLine={false} tickCount={4} />
        <Tooltip
          isAnimationActive={false}
          labelFormatter={(v) => `${(Number(v) / 1000).toFixed(2)}秒`}
          formatter={(v, name) => [`${Number(v).toFixed(unit === "G" ? 1 : 0)} ${unit}`, name]}
          contentStyle={{ borderRadius: 8, borderColor: "var(--input)", color: "var(--foreground)" }}
          itemStyle={{ color: "var(--foreground)" }}
        />
        {events.map((e) => (
          <ReferenceLine key={e.label} x={e.time} stroke="var(--foreground)" strokeDasharray="3 3" label={<EventLabel text={e.label} row={e.row ?? 0} />} />
        ))}
        {lines.map((l) => (
          <Line
            key={l.key} dataKey={l.key} name={l.name} stroke={l.color} strokeWidth={2.5} strokeDasharray={l.dashed ? "7 4" : undefined}
            dot={false} activeDot={{ r: 5 }} type="linear" isAnimationActive={false}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  )
})

export function SwingChart({ title, cursor, ...plot }: Props) {
  const first = plot.data[0]?.time ?? 0
  const last = plot.data[plot.data.length - 1]?.time ?? 1
  const pos = cursor === undefined ? 0 : Math.min(1, Math.max(0, (cursor - first) / (last - first)))
  return (
    <figure>
      <figcaption className="font-bold">
        {title}
        <span className="ml-2 text-sm font-normal text-muted-foreground">縦：{plot.unit}　横：秒</span>
      </figcaption>
      <div className="relative">
        <Plot {...plot} />
        {cursor !== undefined && (
          <div
            aria-hidden
            className="pointer-events-none absolute top-11 bottom-9 w-1 -translate-x-1/2 rounded-full border border-foreground bg-ball"
            style={{ left: `calc(${LEFT}px + (100% - ${LEFT + RIGHT}px) * ${pos})` }}
          />
        )}
      </div>
    </figure>
  )
}

export function Legend({ items }: { items: { name: string; color: string; dashed?: boolean }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
      {items.map((i) => (
        <li key={i.name} className="flex items-center gap-2">
          <svg width="26" height="6" aria-hidden>
            <line x1="1" x2="25" y1="3" y2="3" stroke={i.color} strokeWidth="3" strokeDasharray={i.dashed ? "7 4" : undefined} />
          </svg>
          {i.name}
        </li>
      ))}
    </ul>
  )
}
