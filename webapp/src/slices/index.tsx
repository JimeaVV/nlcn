import type { FoodValues } from '../data/schema'

/** The small stack of slices for a dish or a day: thickness by kcal. */
export function Slices({ foods, size = 44 }: { foods: readonly FoodValues[]; size?: number }) {
  return <span style={{ width: size }} data-count={foods.length} />
}
