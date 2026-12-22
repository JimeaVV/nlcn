import { useEffect, useState } from 'react'
import type { Exercise } from '../engine/fitness'
import { type DiaryFood, parseVnFoodData, type VnFoodData } from '../engine/vnFood'
import { type MealPlanTag, parseMealPlanTags } from '../engine/vnMealPlanner'

/** Downloads once and keeps the result; a failure is tried again on the next call. */
export function once<T>(load: () => Promise<T>): () => Promise<T> {
  let result: Promise<T> | undefined
  return () =>
    (result ??= load().catch((error: unknown) => {
      result = undefined
      throw error
    }))
}

/** Vietnamese dishes, their components and the variants of chicken, pork, ... */
export const loadVnFood = once(async (): Promise<VnFoodData> => {
  const [components, dishes, dishNames, variants] = await Promise.all([
    import('../../../assets/data/vn_food/components.csv?raw'),
    import('../../../assets/data/vn_food/dishes.csv?raw'),
    import('../../../assets/data/vn_food/dish_names.csv?raw'),
    import('../../../assets/data/vn_food/food_variants.csv?raw'),
  ])
  return parseVnFoodData({
    components: components.default,
    dishes: dishes.default,
    dishNames: dishNames.default,
    variants: variants.default,
  })
})

export const loadMealPlanTags = once(
  async (): Promise<MealPlanTag[]> => parseMealPlanTags((await import('../../../assets/data/vn_food/meal_plan.csv?raw')).default),
)

interface EnglishFood {
  name: string
  calories_per_100g: number
  protein_g: number
  carb_g: number
  fat_g: number
}

/** The 123 exercises, and the 160 English foods of the first version. */
export const loadRecommendations = once(async (): Promise<{ exercises: Exercise[]; foods: DiaryFood[] }> => {
  const { default: data } = await import('../../../assets/data/recommendations.json')
  return {
    exercises: data.exercises as Exercise[],
    foods: (data.foods as EnglishFood[]).map((food) => ({
      name: food.name,
      search: food.name,
      unitGrams: null,
      unitNameVi: null,
      kcal: food.calories_per_100g,
      protein: food.protein_g,
      carbs: food.carb_g,
      fat: food.fat_g,
    })),
  }
})

export type Loaded<T> = { state: 'loading' } | { state: 'failed'; retry: () => void } | { state: 'ready'; value: T }

/** Data for a component; `load` must keep its identity between renders. */
export function useLoaded<T>(load: () => Promise<T>): Loaded<T> {
  const [attempt, setAttempt] = useState(0)
  const [loaded, setLoaded] = useState<Loaded<T>>({ state: 'loading' })
  useEffect(() => {
    let stale = false
    load().then(
      (value) => stale || setLoaded({ state: 'ready', value }),
      (error: unknown) => {
        console.error(error)
        if (!stale) setLoaded({ state: 'failed', retry: () => setAttempt((n) => n + 1) })
      },
    )
    return () => {
      stale = true
    }
  }, [load, attempt])
  return loaded
}
