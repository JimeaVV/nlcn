import { inputNumber, parseDecimal } from '../../app/format'
import { type NutritionTargetIssue, type NutritionTargets, calculateNutritionTargets, NutritionTargetError } from '../../engine/nutritionTargets'
import { type Gender, type NutritionGoal, type UserProfile, validateProfile } from '../../engine/profile'
import type { Language } from '../../engine/vnFood'

// The profile as typed: numbers stay text until they are read, so "68," on
// the way to "68,4" is not touched.

export interface Form {
  age: string
  height: string
  weight: string
  gender: Gender
  activityLevel: number
  goal: NutritionGoal
  customCalories: boolean
  calories: string
  customProtein: boolean
  protein: string
}
export type NumberKey = 'age' | 'height' | 'weight' | 'calories' | 'protein'
export type FieldIssue = 'empty' | 'number' | 'whole' | 'metres' | 'range'

/** Shown before anything is saved; the screen says that it is a sample. */
export const sample: UserProfile = {
  age: 21,
  gender: 'male',
  height: 175,
  weight: 70,
  activityLevel: 1.55,
  goal: 'maintain',
  calorieOverride: null,
  proteinOverride: null,
}

export const toForm = (profile: UserProfile, language: Language): Form => ({
  age: String(profile.age),
  height: inputNumber(profile.height, language),
  weight: inputNumber(profile.weight, language),
  gender: profile.gender,
  activityLevel: profile.activityLevel,
  goal: profile.goal,
  customCalories: profile.calorieOverride !== null,
  calories: profile.calorieOverride === null ? '' : inputNumber(profile.calorieOverride, language),
  customProtein: profile.proteinOverride !== null,
  protein: profile.proteinOverride === null ? '' : inputNumber(profile.proteinOverride, language),
})

/** "2.500", "2,500" and "2 500" are 2500: nobody aims for thousandths of a kcal. */
export function parseCalories(text: string): number | null {
  const grouped = /^(\d{1,2})[.,\s](\d{3})$/.exec(text.trim())
  return grouped ? Number(grouped[1]! + grouped[2]!) : parseDecimal(text)
}

const limits: Record<NumberKey, (value: number) => boolean> = {
  age: (value) => value >= 18 && value <= 100,
  height: (value) => value > 0 && value <= 300,
  weight: (value) => value > 0 && value <= 500,
  calories: (value) => value >= 1000 && value <= 10000,
  protein: (value) => value > 0 && value <= 500,
}

export function readNumber(key: NumberKey, text: string): { value: number } | { issue: FieldIssue } {
  if (text.trim() === '') return { issue: 'empty' }
  const value = key === 'calories' ? parseCalories(text) : parseDecimal(text)
  if (value === null) return { issue: 'number' }
  if (key === 'age' && !Number.isInteger(value)) return { issue: 'whole' }
  if (key === 'height' && value > 0.5 && value < 3) return { issue: 'metres' }
  return limits[key](value) ? { value } : { issue: 'range' }
}

export interface Reading {
  profile: UserProfile | null
  /** Null while a field is wrong or the targets are out of reach. */
  targets: NutritionTargets | null
  issues: Partial<Record<NumberKey, FieldIssue>>
  /** Every field is fine alone, but together they give no usable target. */
  targetIssue: NutritionTargetIssue | null
}

export function readForm(form: Form): Reading {
  const issues: Reading['issues'] = {}
  const read = (key: NumberKey) => {
    const result = readNumber(key, form[key])
    if ('value' in result) return result.value
    issues[key] = result.issue
    return 0
  }
  const profile: UserProfile = {
    age: read('age'),
    gender: form.gender,
    height: read('height'),
    weight: read('weight'),
    activityLevel: form.activityLevel,
    goal: form.goal,
    calorieOverride: form.customCalories ? read('calories') : null,
    proteinOverride: form.customProtein ? read('protein') : null,
  }
  if (Object.keys(issues).length > 0) return { profile: null, targets: null, issues, targetIssue: null }
  try {
    validateProfile(profile)
    return { profile, targets: calculateNutritionTargets(profile), issues, targetIssue: null }
  } catch (error) {
    // Very small bodies can have a BMR below zero: no usable calories either.
    return { profile: null, targets: null, issues, targetIssue: error instanceof NutritionTargetError ? error.issue : 'calorieRange' }
  }
}

/** What the formula says, whatever is set by hand; to fill a field when its switch goes on. */
export function estimateOf(form: Form): { calories: number; protein: number } | null {
  const targets = readForm({ ...form, customCalories: false, customProtein: false }).targets
  return targets && { calories: targets.estimated_calories, protein: Math.round(targets.estimated_protein) }
}

/** The measured expenditure turned into a target for the goal, inside the accepted range. */
export const targetFrom = (tdee: number, factor: number) => Math.min(10000, Math.max(1000, Math.round(tdee * factor)))

export type Draft = Partial<Form>

/** The fields that differ from what is saved; "68.4" and "68,4" are the same. */
export function changes(base: Form, draft: Draft): Draft {
  const same = (key: keyof Form) => {
    const value = draft[key]
    if (value === base[key]) return true
    if (typeof value !== 'string' || !(key in limits)) return false
    const typed = readNumber(key as NumberKey, value)
    const saved = readNumber(key as NumberKey, base[key] as string)
    return 'value' in typed && 'value' in saved && typed.value === saved.value
  }
  return Object.fromEntries(
    (Object.keys(draft) as (keyof Form)[])
      .filter((key) => {
        // A number behind a switch that is off changes nothing.
        if (key === 'calories' && !(draft.customCalories ?? base.customCalories)) return false
        if (key === 'protein' && !(draft.customProtein ?? base.customProtein)) return false
        return !same(key)
      })
      .map((key) => [key, draft[key]]),
  )
}

export const weightLimits = { ok: (kg: number) => kg > 0 && kg <= 500 }

/** 684 typed for 68,4: far enough from the last weigh-in to ask. */
export const looksLikeSlip = (kg: number, previous: number | undefined) =>
  previous !== undefined && Math.abs(kg - previous) > Math.max(5, previous * 0.12)
