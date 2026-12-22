import { groupFoods } from '../../data/meals'
import type { AllRows, FoodLogRow, FoodValues } from '../../data/schema'
import type { Totals } from '../../engine/macroSplit'
import { hasNutrition, type Language, nameOf, partGrams, type Per100g, type VnComponent, type VnFoodData } from '../../engine/vnFood'
import type { FoodEntry, Serving } from '../../food/foods'

/**
 * The name to log for a food that stands alone. The diary reads "x (y)" as
 * component x of dish y, so "Ức gà hầm (bỏ da)" is logged with a comma.
 */
export const logName = (name: string) => name.replace(/^(.+) \(([^()]+)\)$/s, '$1, $2')

/** The ways to count a food, the usual one first: "phần" goes when a bowl or a glass weighs the same. */
export function countsOf(entry: FoodEntry): Serving[] {
  const named = entry.servings.filter((serving) => serving.name !== 'phần')
  return entry.servings.filter((serving) => serving.name !== 'phần' || !named.some((other) => other.grams === serving.grams))
}

export interface Part {
  component: VnComponent & Per100g
  /** In one serving. */
  grams: number
}

/** The components of a dish in one serving; null for a food that is not a dish. */
export function dishParts(entry: FoodEntry, vn: VnFoodData): Part[] | null {
  const dish = entry.dish === null ? undefined : vn.dishByCode.get(entry.dish)
  if (!dish) return null
  return dish.parts.flatMap((part) => {
    const component = vn.components.get(part.component)!
    return hasNutrition(component) ? [{ component, grams: partGrams(part, component) }] : []
  })
}

const portion = (food: Per100g, name: string, grams: number): FoodValues => ({
  food_name: name,
  grams,
  calories: (food.kcal * grams) / 100,
  protein: (food.protein * grams) / 100,
  carbs: (food.carbs * grams) / 100,
  fat: (food.fat * grams) / 100,
})

/** What goes into the diary: one row, or one per component for a dish that has several. */
export const foodRow = (entry: FoodEntry, grams: number, language: Language) => portion(entry, logName(nameOf(entry, language)), grams)
export const dishRows = (entry: FoodEntry, parts: readonly Part[], language: Language) =>
  parts
    .filter((part) => part.grams > 0)
    .map(({ component, grams }) => {
      const dish = nameOf(entry, language)
      return portion(component, parts.length === 1 ? logName(dish) : `${nameOf(component, language)} (${dish})`, grams)
    })

/** A logged food at another amount. One logged without grams counts in times of what was logged. */
export function resized(row: FoodLogRow, amount: number): FoodLogRow {
  const by = amount / (row.grams ?? 1)
  return {
    ...row,
    grams: row.grams === null ? null : amount,
    calories: row.calories * by,
    protein: row.protein * by,
    carbs: row.carbs * by,
    fat: row.fat * by,
  }
}

export interface QuickFood {
  name: string
  foods: FoodValues[]
  calories: number
}

const values = ({ food_name, grams, calories, protein, carbs, fat }: FoodValues): FoodValues => ({
  food_name,
  grams,
  calories,
  protein,
  carbs,
  fat,
})

/** What was eaten lately, newest first; a dish logged as components is one food. */
export function recentDishes(rows: Readonly<AllRows>, skip: ReadonlySet<string>, limit = 8): QuickFood[] {
  const found = new Map<string, QuickFood>()
  const days = new Map<string, FoodLogRow[]>()
  for (const row of [...rows.food_log].sort((a, b) => a.id - b.id)) {
    const day = days.get(row.logged_date)
    if (day) day.push(row)
    else days.set(row.logged_date, [row])
  }
  for (const [, day] of [...days].sort(([a], [b]) => (a < b ? 1 : -1))) {
    for (const group of groupFoods(day).sort((a, b) => b.key - a.key)) {
      if (found.size === limit) break
      if (skip.has(group.name) || found.has(group.name)) continue
      found.set(group.name, { name: group.name, foods: group.foods.map(({ row }) => values(row)), calories: group.calories })
    }
    if (found.size === limit) break
  }
  return [...found.values()]
}

/** 4 kcal per gram of carbs and protein, 9 of fat. */
export const macroEnergy = ({ protein, carbs, fat }: Omit<Totals, 'calories'>) => 4 * protein + 4 * carbs + 9 * fat
