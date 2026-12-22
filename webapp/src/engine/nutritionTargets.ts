import { type NutritionGoal, type UserProfile, validateProfile } from './profile'

export type NutritionTargetIssue = 'calorieRange' | 'proteinRange' | 'proteinExceedsCalories'

export class NutritionTargetError extends Error {
  constructor(readonly issue: NutritionTargetIssue) {
    super(`Nutrition target rejected: ${issue}`)
  }
}

/** How far the calorie target sits from TDEE; product assumptions. */
export const goalCalorieFactor: Record<NutritionGoal, number> = { lose: 0.9, maintain: 1, gain: 1.1 }

/** Snake case: these fields are stored inside a saved meal plan. */
export interface NutritionTargets {
  bmr: number
  tdee: number
  target_calories: number
  protein_target: number
  goal: NutritionGoal
  calorie_source: 'estimated' | 'manual'
  protein_source: 'estimated' | 'manual'
  estimated_calories: number
  estimated_protein: number
}

const roundHalfUp = (value: number) => Math.floor(value + 0.5)

/**
 * Starting estimates (Mifflin-St Jeor times activity), not clinical advice.
 * A manual target replaces its estimate independently of the other one.
 */
export function calculateNutritionTargets(profile: UserProfile): NutritionTargets {
  validateProfile(profile)
  const bmr = 10 * profile.weight + 6.25 * profile.height - 5 * profile.age + (profile.gender === 'male' ? 5 : -161)
  const tdee = bmr * profile.activityLevel
  if (!(bmr > 0 && tdee > 0)) throw new RangeError('BMR and TDEE must be greater than 0.')
  const estimatedCalories = roundHalfUp(tdee * goalCalorieFactor[profile.goal])
  const estimatedProtein = profile.weight * 1.8
  const calories = profile.calorieOverride ?? estimatedCalories
  const protein = profile.proteinOverride ?? estimatedProtein
  if (calories < 1000 || calories > 10000) throw new NutritionTargetError('calorieRange')
  if (protein <= 0 || protein > 500) throw new NutritionTargetError('proteinRange')
  if (protein * 4 > calories) throw new NutritionTargetError('proteinExceedsCalories')
  return {
    bmr: roundHalfUp(bmr),
    tdee: roundHalfUp(tdee),
    target_calories: calories,
    protein_target: protein,
    goal: profile.goal,
    calorie_source: profile.calorieOverride === null ? 'estimated' : 'manual',
    protein_source: profile.proteinOverride === null ? 'estimated' : 'manual',
    estimated_calories: estimatedCalories,
    estimated_protein: estimatedProtein,
  }
}
