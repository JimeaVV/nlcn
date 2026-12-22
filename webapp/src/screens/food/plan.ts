import type { FoodValues, MealSlot } from '../../data/schema'
import { type MealName, mealNames } from '../../engine/vnMealPlanner'
import { logName } from './portions'

// A plan as it is stored (plan_json) and shown. Plans of older versions and of
// the Android app are read here too, so every field is checked.

export interface PlanFood {
  name: string
  /** With its portion: "1 suất Phở bò". */
  label: string
  detail: string
  grams: number | null
  calories: number | null
  protein: number | null
  carbs: number
  fat: number
}

export interface PlanMeal {
  name: MealName
  calories: number
  protein: number
  carbs: number
  fat: number
  foods: PlanFood[]
}

export interface PlanView {
  bmr: number
  tdee: number
  target: { calories: number; protein: number }
  total: { calories: number; protein: number; carbs: number; fat: number }
  meals: PlanMeal[]
}

/** The order of a day. */
const order: readonly MealName[] = ['Breakfast', 'Lunch', 'Snack', 'Dinner']
export const slotOf: Record<MealName, MealSlot> = { Breakfast: 'breakfast', Lunch: 'lunch', Snack: 'snack', Dinner: 'dinner' }

class BrokenPlan extends Error {}
type Fields = Record<string, unknown>
const fields = (value: unknown): Fields => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new BrokenPlan('Not an object')
  return value as Fields
}
const finite = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : null)
const number = (from: Fields, key: string): number => {
  const value = finite(from[key])
  if (value === null) throw new BrokenPlan(`${key} is missing`)
  return value
}
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

/** Throws for anything that is not a whole plan. */
export function readPlan(response: unknown): PlanView {
  const all = fields(response)
  const data = fields(all['data'])
  const meals = fields(data['meals'])
  const read = order
    .filter((name) => name in meals)
    .map((name): PlanMeal => {
      const meal = fields(meals[name])
      if (!Array.isArray(meal['items'])) throw new BrokenPlan('A meal has no items')
      return {
        name,
        calories: number(meal, 'calo'),
        protein: number(meal, 'protein'),
        carbs: number(meal, 'carb'),
        fat: number(meal, 'fat'),
        foods: meal['items'].map((value): PlanFood => {
          const item = fields(value)
          const label = text(item['display_name']) || text(item['name'])
          if (label === '') throw new BrokenPlan('A food has no name')
          return {
            label,
            name: text(item['name']) || label,
            detail: text(item['suggested_prep']),
            grams: finite(item['portion_g']),
            calories: finite(item['serving_calo']),
            protein: finite(item['serving_protein']),
            carbs: finite(item['serving_carb']) ?? 0,
            fat: finite(item['serving_fat']) ?? 0,
          }
        }),
      }
    })
  if (read.length === 0 || Object.keys(meals).some((name) => !(mealNames as readonly string[]).includes(name))) {
    throw new BrokenPlan('Unknown meals')
  }
  return {
    bmr: number(all, 'bmr'),
    tdee: number(all, 'tdee'),
    target: { calories: number(all, 'target_calories'), protein: number(data, 'protein_target') },
    total: {
      calories: number(data, 'total_calo'),
      protein: number(data, 'total_protein'),
      carbs: number(data, 'total_carb'),
      fat: number(data, 'total_fat'),
    },
    meals: read,
  }
}

export function readSavedPlan(json: string): PlanView | null {
  try {
    return readPlan(JSON.parse(json))
  } catch {
    return null
  }
}

/** Percent over (+) or under (-) the target. */
export const deviation = (value: number, target: number) => (target > 0 ? ((value - target) / target) * 100 : 0)

/** Calories within 5%, protein from -10% to +20%. */
export function meetsTargets({ total, target }: PlanView): boolean {
  const protein = deviation(total.protein, target.protein)
  return Math.abs(deviation(total.calories, target.calories)) <= 5 && protein >= -10 && protein <= 20
}

/** The rows for the diary, or null when a food has no numbers of its own. */
export function planRows(plan: PlanView): { meal: MealSlot; food: FoodValues }[] | null {
  const rows = plan.meals.flatMap(({ name, foods }) => foods.map((food) => ({ meal: slotOf[name], food })))
  if (rows.length === 0 || rows.some(({ food }) => food.calories === null || food.protein === null)) return null
  return rows.map(({ meal, food }) => ({
    meal,
    food: {
      food_name: logName(food.name),
      grams: food.grams !== null && food.grams > 0 ? food.grams : null,
      calories: food.calories!,
      protein: food.protein!,
      carbs: food.carbs,
      fat: food.fat,
    },
  }))
}
