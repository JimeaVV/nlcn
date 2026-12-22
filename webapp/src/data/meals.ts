import type { FoodLogRow, MealSlot } from './schema'

/** The order of a day, for lists and for the stack of slices. */
export const dayOrder: readonly MealSlot[] = ['breakfast', 'lunch', 'snack', 'dinner']

/** The meal most likely meant at this hour. */
export function mealAt(hour: number): MealSlot {
  if (hour < 10) return 'breakfast'
  if (hour < 14) return 'lunch'
  return hour >= 17 && hour <= 20 ? 'dinner' : 'snack'
}

export interface FoodGroup {
  key: number
  meal: MealSlot
  /** The dish, or the food when it stands alone. */
  name: string
  /** One row per food; a dish logged as components has several. */
  foods: { row: FoodLogRow; name: string }[]
  calories: number
}

/**
 * The foods of one day as people think of them: neighbouring rows named
 * "component (dish)" of the same meal are one dish.
 */
export function groupFoods(rows: readonly FoodLogRow[]): FoodGroup[] {
  const groups: (FoodGroup & { dish: string | null })[] = []
  for (const meal of dayOrder) {
    let open: (typeof groups)[number] | undefined
    for (const row of rows) {
      if (row.meal !== meal) continue
      const [, part, dish = null] = /^(.+) \((.+)\)$/s.exec(row.food_name) ?? []
      // The first component again is a second helping, not a bigger dish.
      if (open && dish !== null && open.dish === dish && open.foods[0]!.name !== part) {
        open.foods.push({ row, name: part! })
        open.calories += row.calories
      } else {
        open = { key: row.id, meal, dish, name: dish ?? row.food_name, foods: [{ row, name: part ?? row.food_name }], calories: row.calories }
        groups.push(open)
      }
    }
  }
  // A lone component keeps its full name.
  return groups.map(({ dish, ...group }) =>
    dish !== null && group.foods.length === 1
      ? { ...group, name: group.foods[0]!.row.food_name, foods: [{ row: group.foods[0]!.row, name: group.foods[0]!.row.food_name }] }
      : group,
  )
}
