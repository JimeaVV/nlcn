import type { CSSProperties } from 'react'
import { formatNumber, formatShortDay, withUnit } from '../app/format'
import { defineText, useText } from '../app/text'
import { type DayKey, dayNumber } from '../engine/days'
import type { MacroTargets } from '../engine/macroSplit'

const words = defineText({
  vi: {
    carbs: 'Carb',
    protein: 'Đạm',
    fat: 'Béo',
    of: (name: string, eaten: string, target: string) => `${name}: ${eaten} trên ${target}`,
  },
  en: {
    carbs: 'Carbs',
    protein: 'Protein',
    fat: 'Fat',
    of: (name: string, eaten: string, target: string) => `${name}: ${eaten} of ${target}`,
  },
})

/** Carbs, protein and fat in grams, against their targets when there are any. */
export function MacroBars({ eaten, targets }: { eaten: MacroTargets; targets: MacroTargets | null }) {
  const t = useText(words)
  return (
    <div className="macros">
      {(['carbs', 'protein', 'fat'] as const).map((key) => {
        const target = targets?.[key]
        const share = target ? Math.min(1, eaten[key] / target) : 0
        const value = formatNumber(eaten[key], eaten[key] > 0 && eaten[key] < 100 ? 1 : 0)
        return (
          <div key={key} className="macro">
            <span>{t[key]}</span>
            <span>
              <b>{value}</b>
              <small>{target === undefined ? withUnit('', 'g') : `/${withUnit(formatNumber(target), 'g')}`}</small>
            </span>
            {target !== undefined && (
              <i
                className={eaten[key] > target ? 'over' : ''}
                style={{ '--share': share, '--colour': `var(--${key})` } as CSSProperties}
                role="img"
                aria-label={t.of(t[key], value, withUnit(formatNumber(target), 'g'))}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}

export interface Point {
  day: DayKey
  value: number
}

/** A line over real dates. Give it 2 points or more, oldest first. */
export function TrendChart({
  points,
  minPad,
  format,
  label,
  height = 120,
}: {
  points: readonly Point[]
  /** The least room above and below, in the unit of the values. */
  minPad: number
  format: (value: number) => string
  /** The whole chart in words. */
  label: string
  height?: number
}) {
  const values = points.map((point) => point.value)
  const low = Math.min(...values)
  const high = Math.max(...values)
  const pad = Math.max((high - low) * 0.15, minPad)
  const bottom = Math.max(0, low - pad)
  const top = high + pad
  const start = dayNumber(points[0]!.day)
  const span = Math.max(1, dayNumber(points.at(-1)!.day) - start)
  // Several sessions of one day stand side by side instead of on top of each other.
  const x = (index: number) =>
    span === 1 && points[0]!.day === points.at(-1)!.day
      ? (index / (points.length - 1)) * 100
      : ((dayNumber(points[index]!.day) - start) / span) * 100
  const y = (value: number) => ((top - value) / (top - bottom)) * 100
  const last = points.length - 1
  return (
    <figure className="chart" role="img" aria-label={label}>
      <div className="chart-plot" style={{ height }}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path className="chart-line" d={points.map((point, i) => `${i ? 'L' : 'M'}${x(i)} ${y(point.value)}`).join('')} />
        </svg>
        {points.length <= 30 &&
          points.map((point, i) => i < last && <i key={i} style={{ left: `${x(i)}%`, top: `${y(point.value)}%` }} />)}
        <i className="last" style={{ left: '100%', top: `${y(values[last]!)}%` }} />
        <b className={`first num ${values[1]! > values[0]! ? 'below' : ''}`} style={{ left: 0, top: `${y(values[0]!)}%` }}>
          {format(values[0]!)}
        </b>
        <b className={`last num ${values[last - 1]! > values[last]! ? 'below' : ''}`} style={{ left: '100%', top: `${y(values[last]!)}%` }}>
          {format(values[last]!)}
        </b>
      </div>
      <div className="chart-ends num" aria-hidden="true">
        <span>{formatShortDay(points[0]!.day)}</span>
        <span>{formatShortDay(points[last]!.day)}</span>
      </div>
    </figure>
  )
}
