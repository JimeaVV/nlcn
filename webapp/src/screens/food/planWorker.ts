import type { VnFoodData } from '../../engine/vnFood'
import { generateVnMealPlan, type MealPlanOptions, type MealPlanTag, MealPlanUnavailableError, type VnMealPlan } from '../../engine/vnMealPlanner'

export interface PlanRequest {
  data: VnFoodData
  tags: MealPlanTag[]
  options: MealPlanOptions
}
export type PlanAnswer = { plan: VnMealPlan } | { failed: 'unavailable' | 'error'; message: string }

addEventListener('message', ({ data: { data, tags, options } }: MessageEvent<PlanRequest>) => {
  let answer: PlanAnswer
  try {
    answer = { plan: generateVnMealPlan(data, tags, options) }
  } catch (error) {
    answer = { failed: error instanceof MealPlanUnavailableError ? 'unavailable' : 'error', message: String(error) }
  }
  postMessage(answer)
})
