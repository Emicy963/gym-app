import { type PointerEvent, useState } from 'react'

import { oneDecimal } from '../lib/body'
import { shortDate } from '../lib/dates'
import { formatDecimal } from '../lib/decimal'
import { ticksFor } from '../lib/ticks'

export interface Point {
  id: string
  date: string
  value: number
  /** Quando existe, é esta a linha, e os valores ficam só como pontos. */
  trend?: number | null
}

const WIDTH = 360
const HEIGHT = 170
const LEFT = 34
const RIGHT = 12
const TOP = 10
const BOTTOM = 24

/** Uma linha ao longo do tempo. Os mesmos valores têm de estar também em texto no ecrã. */
export function LineChart({ points, label, unit }: { points: Point[]; label: string; unit: string }) {
  const [picked, setPicked] = useState<string>()
  const times = points.map((point) => Date.parse(point.date))
  const values = points.map((point) => point.value)
  const ticks = ticksFor(Math.min(...values), Math.max(...values))
  const [low, high] = [ticks[0], ticks.at(-1)!]
  const [start, end] = [times[0], times.at(-1)!]

  // No mesmo dia não há eixo de tempo: espalham-se pela ordem.
  const x = (i: number) => {
    const share = end > start ? (times[i] - start) / (end - start) : i / (points.length - 1)
    return LEFT + share * (WIDTH - LEFT - RIGHT)
  }
  const smoothed = points.some((point) => point.trend != null)
  const line = points.flatMap((point, i) => {
    const value = smoothed ? point.trend : point.value
    return value == null ? [] : [`${x(i)},${y(value)}`]
  })

  function y(value: number) {
    return TOP + ((high - value) / (high - low)) * (HEIGHT - TOP - BOTTOM)
  }

  const found = points.findIndex((point) => point.id === picked)
  const current = found < 0 ? points.length - 1 : found

  function pick(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    const at = ((event.clientX - box.left) / box.width) * WIDTH
    const nearest = points.reduce(
      (best, _, i) => (Math.abs(x(i) - at) < Math.abs(x(best) - at) ? i : best),
      0,
    )
    setPicked(points[nearest].id)
  }

  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="flex items-baseline justify-between gap-3">
        <span className="text-[15px] text-soft">{label}</span>
        <span className="text-[15px] text-soft">
          <span className="num text-xl font-bold text-ink">
            {formatDecimal(points[current].value)} {unit}
          </span>
          {points[current].trend != null &&
            `, média ${formatDecimal(oneDecimal(points[current].trend))}`}
          , {shortDate(points[current].date)}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`${label}: de ${formatDecimal(values[0])} para ${formatDecimal(values.at(-1)!)} ${unit}, em ${points.length} registos`}
        onPointerDown={pick}
        onPointerMove={pick}
        className="w-full touch-pan-y select-none"
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={LEFT}
              x2={WIDTH - RIGHT}
              y1={y(tick)}
              y2={y(tick)}
              className="stroke-line"
            />
            <text
              x={LEFT - 8}
              y={y(tick) + 4}
              textAnchor="end"
              className="num fill-soft text-[13px]"
            >
              {tick}
            </text>
          </g>
        ))}
        <line
          x1={x(current)}
          x2={x(current)}
          y1={TOP}
          y2={HEIGHT - BOTTOM}
          className="stroke-edge"
        />
        <polyline
          points={line.join(' ')}
          fill="none"
          strokeWidth={4}
          strokeLinejoin="round"
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray="1 1"
          className="animate-draw stroke-mark"
        />
        {smoothed &&
          points.map((point, i) => (
            <circle key={point.id} cx={x(i)} cy={y(point.value)} r={2} className="fill-soft" />
          ))}
        <circle
          cx={x(current)}
          cy={y(points[current].value)}
          r={6}
          strokeWidth={3}
          className="fill-hue stroke-mark"
        />
        <text x={LEFT} y={HEIGHT - 5} className="fill-soft text-[13px]">
          {shortDate(points[0].date)}
        </text>
        <text x={WIDTH - RIGHT} y={HEIGHT - 5} textAnchor="end" className="fill-soft text-[13px]">
          {shortDate(points.at(-1)!.date)}
        </text>
      </svg>
    </figure>
  )
}
