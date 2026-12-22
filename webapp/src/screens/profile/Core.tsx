import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { isCalm } from '../../app/preferences'
import { tileUrl } from '../../slices'
import styles from './Core.module.css'

// The daily target as the frame of Today's stack, filled by the three macros:
// one scale in kcal for the layers, the frame and what the body burns.

const layers = [
  ['carbs', 'com'],
  ['protein', 'ga'],
  ['fat', 'mo'],
] as const
export type Layer = (typeof layers)[number][0]
export type Energy = Record<Layer, number>

const half = 46
const slope = 0.36
const lean = half * slope
const gapBetweenLabels = 34

export function Core({
  energy,
  burn,
  height,
  dim,
  label,
  layer,
  burnLabel,
}: {
  /** kcal from each macro; together the target. */
  energy: Energy
  burn: number
  height: number
  dim: boolean
  label: string
  layer: (name: Layer) => ReactNode
  burnLabel: ReactNode
}) {
  const id = useId()
  const [carbs, protein, fat, burned] = useTween([energy.carbs, energy.protein, energy.fat, burn])
  const total = carbs! + protein! + fat!
  const scale = height / Math.max(total, burned!, 1)
  const top = lean * 2 + 3
  const floor = top + height
  const y = (kcal: number) => floor - kcal * scale

  let below = 0
  const boxes = layers.map(([name, tile], index) => {
    const size = [carbs!, protein!, fat!][index]!
    const box = { name, tile, top: y(below + size), size: size * scale }
    below += size
    return box
  })
  const marks = [
    { key: 'burn', at: y(burned!), node: burnLabel },
    ...boxes.toReversed().map(({ name, top, size }) => ({ key: name, at: top + size / 2, node: layer(name) })),
  ]
  const places = spread(marks.map((mark) => mark.at), gapBetweenLabels, top, floor + lean)
  const ring = (at: number) => `M${-half} ${at - lean}L0 ${at - 2 * lean}L${half} ${at - lean}L0 ${at}Z`

  // A whole ring floats above the stack; below the top only its front shows.
  const burnMark = `${burned! > total ? `${ring(y(burned!))}M0 ${y(burned!)}` : `M${-half} ${y(burned!) - lean}L0 ${y(burned!)}`}L${half} ${y(burned!) - lean}`

  return (
    <div className={`${styles.core} ${dim ? styles.dim : ''}`} role="img" aria-label={label} style={{ height: floor + 6 }}>
      <svg width={half * 2 + 34} height={floor + 6} viewBox={`${-half - 4} 0 ${half * 2 + 34} ${floor + 6}`} aria-hidden="true">
        <defs>
          {layers.map(([name, tile]) => (
            <pattern key={name} id={`${id}${name}`} width="92" height="92" patternUnits="userSpaceOnUse">
              <image href={tileUrl(tile)} width="92" height="92" preserveAspectRatio="none" />
            </pattern>
          ))}
        </defs>
        {boxes.map(({ name, top: at, size }) => (
          <g key={name}>
            {[-1, 1].map((side) => (
              <g key={side} transform={`translate(${side < 0 ? -half : 0} ${side < 0 ? at - lean : at}) skewY(${(-side * Math.atan(slope) * 180) / Math.PI})`}>
                <rect width={half} height={Math.max(0, size)} fill={`url(#${id}${name})`} />
                <rect width={half} height={Math.max(0, size)} className={side < 0 ? styles.shadow : styles.light} />
                <path d={`M0 .5H${half}`} className={styles.edge} />
              </g>
            ))}
          </g>
        ))}
        <path d={ring(y(total))} fill={`url(#${id}fat)`} />
        <path d={ring(y(total))} className={styles.lid} />
        <path d={ring(y(total))} className={styles.frame} />
        {marks.map((mark, index) => {
          const from = mark.key === 'burn' ? mark.at - lean : mark.at - lean / 2
          return (
            <path
              key={mark.key}
              className={mark.key === 'burn' ? styles.burn : styles.lead}
              d={`${mark.key === 'burn' ? burnMark : `M${half + 1} ${from}`}L${half + 14} ${places[index]! - lean}H${half + 26}`}
            />
          )
        })}
      </svg>
      {marks.map((mark, index) => (
        <div key={mark.key} className={styles.label} style={{ top: places[index]! - lean }}>
          {mark.node}
        </div>
      ))}
    </div>
  )
}

/** Moves labels apart, keeping their order, so that none covers another. */
export function spread(at: readonly number[], gap: number, low: number, high: number): number[] {
  const order = at.map((value, index) => ({ value, index })).sort((a, b) => a.value - b.value || a.index - b.index)
  const places = order.map(({ value }) => value)
  for (let i = 0; i < places.length; i++) places[i] = Math.max(places[i]!, i === 0 ? low : places[i - 1]! + gap)
  for (let i = places.length - 1; i >= 0; i--) places[i] = Math.min(places[i]!, i === places.length - 1 ? high : places[i + 1]! - gap)
  const result: number[] = []
  order.forEach(({ index }, i) => (result[index] = places[i]!))
  return result
}

/** Follows new values quickly; at once when things should not move. */
export function useTween(values: readonly number[]): readonly number[] {
  const [shown, setShown] = useState(values)
  const current = useRef(values)
  const wanted = values.join()
  useEffect(() => {
    const to = wanted.split(',').map(Number)
    const from = current.current
    const show = (next: readonly number[]) => {
      current.current = next
      setShown(next)
    }
    if (from.join() === wanted) return
    if (isCalm()) return show(to)
    const start = performance.now()
    let frame = requestAnimationFrame(function step(now) {
      const share = Math.min(1, Math.max(0, (now - start) / 320))
      const eased = 1 - (1 - share) ** 3
      show(share === 1 ? to : to.map((value, i) => from[i]! + (value - from[i]!) * eased))
      if (share < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [wanted])
  return shown
}
