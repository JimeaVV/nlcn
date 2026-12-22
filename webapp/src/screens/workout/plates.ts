import { isRecord, localValue } from './local'

/** Plates found in most gyms, in kg. */
export const plateSizes = [25, 20, 15, 10, 5, 2.5, 1.25] as const

/** The plates for one side, inside to outside; null when the bar alone is heavier. */
export function platesFor(total: number, bar: number): { side: number[]; missing: number } | null {
  if (!(total >= bar)) return null
  let left = (total - bar) / 2
  const side: number[] = []
  for (const plate of plateSizes) {
    while (left >= plate - 1e-6) {
      side.push(plate)
      left -= plate
    }
  }
  return { side, missing: left < 1e-6 ? 0 : left * 2 }
}

export type BarKind = 'barbell' | 'ez'
export const barKind = (equipment: string | undefined): BarKind | null =>
  equipment === 'Barbell' ? 'barbell' : equipment === 'E-Z Curl Bar' ? 'ez' : null

export const barWeights = [20, 15, 10, 8] as const
/** Bars differ between gyms; these are the usual ones until the person says otherwise. */
const usual: Record<BarKind, number> = { barbell: 20, ez: 10 }
export const bars = localValue('macrorunner.bars', (stored): Record<BarKind, number> => {
  const known = (kind: BarKind) => {
    const value = isRecord(stored) ? stored[kind] : undefined
    return barWeights.some((weight) => weight === value) ? (value as number) : usual[kind]
  }
  return { barbell: known('barbell'), ez: known('ez') }
})
