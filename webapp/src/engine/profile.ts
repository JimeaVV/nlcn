export const nutritionGoals = ['lose', 'maintain', 'gain'] as const
export type NutritionGoal = (typeof nutritionGoals)[number]
export type Gender = 'male' | 'female'
export const activityFactors = [1.2, 1.375, 1.55, 1.725, 1.9] as const

export interface UserProfile {
  age: number
  gender: Gender
  /** cm */
  height: number
  /** kg */
  weight: number
  activityLevel: number
  goal: NutritionGoal
  /** Manual daily targets that replace the estimates; null to estimate. */
  calorieOverride: number | null
  proteinOverride: number | null
}

export type ProfileField = 'age' | 'gender' | 'height' | 'weight' | 'activityLevel' | 'calorieOverride' | 'proteinOverride'

export class ProfileError extends Error {
  constructor(readonly field: ProfileField) {
    super(`Invalid profile field: ${field}`)
  }
}

/** Checks entered values; whether the targets are reachable is checked later. */
export function validateProfile(profile: UserProfile): void {
  const { age, gender, height, weight, activityLevel, calorieOverride, proteinOverride } = profile
  const check = (ok: boolean, field: ProfileField) => {
    if (!ok) throw new ProfileError(field)
  }
  check(Number.isInteger(age) && age >= 18 && age <= 100, 'age')
  check(gender === 'male' || gender === 'female', 'gender')
  check(height > 0 && height <= 300, 'height')
  check(weight > 0 && weight <= 500, 'weight')
  check((activityFactors as readonly number[]).includes(activityLevel), 'activityLevel')
  check(calorieOverride === null || (calorieOverride >= 1000 && calorieOverride <= 10000), 'calorieOverride')
  check(proteinOverride === null || (proteinOverride > 0 && proteinOverride <= 500), 'proteinOverride')
}
