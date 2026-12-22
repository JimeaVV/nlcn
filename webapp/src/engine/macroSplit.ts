export interface Totals {
  calories: number
  protein: number
  carbs: number
  fat: number
}

export const emptyTotals: Totals = { calories: 0, protein: 0, carbs: 0, fat: 0 }

export function sumTotals(entries: Iterable<Totals>): Totals {
  const total = { ...emptyTotals }
  for (const entry of entries) {
    total.calories += entry.calories
    total.protein += entry.protein
    total.carbs += entry.carbs
    total.fat += entry.fat
  }
  return total
}

/**
 * Share of the calorie target given to fat: the middle of the adult range of
 * 20–35% of energy (Institute of Medicine, 2005). An estimate, not advice.
 */
const fatEnergyShare = 0.3

export interface MacroTargets {
  carbs: number
  protein: number
  fat: number
}

/** Fat takes 30% of the calories; carbs what is left, never below zero. */
export function estimateMacroTargets(calories: number, protein: number): MacroTargets {
  const fat = (calories * fatEnergyShare) / 9
  const carbEnergy = calories - protein * 4 - fat * 9
  return { carbs: carbEnergy > 0 ? carbEnergy / 4 : 0, protein, fat }
}

/** Percent of eaten energy from each macro; null before any is logged. */
export function energyShares(totals: Totals): MacroTargets | null {
  const carbs = totals.carbs * 4
  const protein = totals.protein * 4
  const fat = totals.fat * 9
  const sum = carbs + protein + fat
  if (sum <= 0) return null
  return { carbs: (carbs / sum) * 100, protein: (protein / sum) * 100, fat: (fat / sum) * 100 }
}
