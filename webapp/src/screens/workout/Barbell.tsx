import type { CSSProperties } from 'react'
import { inputNumber, kg, withUnit } from '../../app/format'
import { defineText, useText } from '../../app/text'
import styles from './Barbell.module.css'
import { type BarKind, bars, barWeights, platesFor } from './plates'

const words = defineText({
  vi: {
    side: (plates: string) => `Mỗi bên ${plates}`,
    empty: 'Chỉ thanh đòn',
    light: (bar: string) => `Nhẹ hơn thanh đòn ${bar}`,
    missing: (kg: string) => `, còn thiếu ${kg}`,
    bar: 'Thanh đòn',
  },
  en: {
    side: (plates: string) => `${plates} per side`,
    empty: 'Just the bar',
    light: (bar: string) => `Lighter than the ${bar} bar`,
    missing: (kg: string) => `, ${kg} short`,
    bar: 'Bar',
  },
})

/** Real plates get thinner and smaller together; these keep a number readable. */
const height: Record<number, number> = { 25: 100, 20: 100, 15: 88, 10: 72, 5: 54, 2.5: 42, 1.25: 34 }
const width: Record<number, number> = { 25: 36, 20: 32, 15: 28, 10: 26, 5: 24, 2.5: 23, 1.25: 27 }

/** One end of the bar as it has to be loaded, read from the collar outwards. */
export function Barbell({ load, kind, choose = false }: { load: number | null; kind: BarKind; choose?: boolean }) {
  const t = useText(words)
  const bar = bars.use()[kind]
  const loaded = load === null ? null : platesFor(load, bar)
  const plates = loaded?.side ?? []
  // Heavy loads repeat a plate; past what fits, one stands for its group.
  const groups: { plate: number; count: number }[] = []
  for (const plate of plates) {
    const last = groups.at(-1)
    if (last?.plate === plate && plates.length > 6) last.count++
    else groups.push({ plate, count: 1 })
  }
  const list = groups.map(({ plate, count }) => (count > 1 ? `${count}×` : '') + inputNumber(plate)).join(' + ')
  const text =
    load === null
      ? ''
      : !loaded
        ? t.light(kg(bar))
        : (plates.length ? t.side(withUnit(list, 'kg')) : t.empty) + (loaded.missing ? t.missing(kg(loaded.missing)) : '')
  return (
    <figure className={styles.figure}>
      <div className={styles.bar} aria-hidden="true">
        <i className={styles.shaft} />
        <i className={styles.collar} />
        {groups.map(({ plate, count }, index) => (
          <b
            key={`${index}-${plate}`}
            className={styles.plate}
            style={{ '--height': `${height[plate]}%`, width: width[plate]! + (count > 1 ? 14 : 0) } as CSSProperties}
          >
            {count > 1 && <small>{count}×</small>}
            {inputNumber(plate)}
          </b>
        ))}
        <i className={styles.sleeve} />
      </div>
      <figcaption>
        <span>{text}</span>
        {choose && (
          <label>
            {t.bar}
            <select value={bar} onChange={(event) => bars.set({ ...bars.get(), [kind]: Number(event.target.value) })}>
              {barWeights.map((weight) => (
                <option key={weight} value={weight}>
                  {kg(weight)}
                </option>
              ))}
            </select>
          </label>
        )}
      </figcaption>
    </figure>
  )
}
