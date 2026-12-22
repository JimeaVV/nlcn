import type { VnFoodData } from '../engine/vnFood'
import { FoodIndex } from './foodIndex'
import { parseFoods } from './foods'

export { FoodIndex } from './foodIndex'
export type { FoodEntry, FoodKind, Serving } from './foods'
export { type Confidence, type FoodMatch, match, type ScannedName } from './match'
export { amountInGrams, dishParts, type FoodPart, nutritionFor, type ScannedAmount, type ScannedPart } from './portion'
export { parseScan, type ResolvedFood, resolveScan, type ScannedFood } from './scan'

let loading: Promise<FoodIndex> | undefined

/**
 * The food list with its index, downloaded on the first call (about 160 KB
 * compressed) and kept for the page. A failed download is tried again on the
 * next call.
 */
export function loadFoodIndex(vn: VnFoodData): Promise<FoodIndex> {
  loading ??= Promise.all([
    import('../../../assets/data/foods/foods.csv?raw'),
    import('../../../assets/data/foods/dishes.csv?raw'),
  ])
    .then(([foods, dishes]) => new FoodIndex(parseFoods({ foods: foods.default, dishes: dishes.default }, vn)))
    .catch((error: unknown) => {
      loading = undefined
      throw error
    })
  return loading
}
