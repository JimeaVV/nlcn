import { useMemo } from 'react'
import { useRows } from '../../app/store'
import { foodsOn, getProfile } from '../../data/diary'
import type { AllRows } from '../../data/schema'
import type { DayKey } from '../../engine/days'
import { estimateMacroTargets, type MacroTargets, sumTotals } from '../../engine/macroSplit'
import { calculateNutritionTargets, NutritionTargetError, type NutritionTargetIssue, type NutritionTargets } from '../../engine/nutritionTargets'
import type { UserProfile } from '../../engine/profile'

export type Goal =
  | { profile: null; targets: null; issue: null }
  | { profile: UserProfile; targets: NutritionTargets; issue: null }
  | { profile: UserProfile; targets: null; issue: NutritionTargetIssue | 'other' }

export function goalOf(rows: Readonly<AllRows>): Goal {
  const profile = getProfile(rows)
  if (!profile) return { profile: null, targets: null, issue: null }
  try {
    return { profile, targets: calculateNutritionTargets(profile), issue: null }
  } catch (error) {
    return { profile, targets: null, issue: error instanceof NutritionTargetError ? error.issue : 'other' }
  }
}

export function useGoal(): Goal {
  const rows = useRows()
  const row = rows.user_profile
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => goalOf(rows), [row])
}

/** One day's foods and totals beside the targets of the profile. */
export function useDay(day: DayKey) {
  const rows = useRows()
  const goal = useGoal()
  return useMemo(() => {
    const foods = foodsOn(rows, day)
    const { targets } = goal
    const macros: MacroTargets | null = targets && estimateMacroTargets(targets.target_calories, targets.protein_target)
    return { foods, eaten: sumTotals(foods), goal, target: targets?.target_calories ?? null, macros }
  }, [rows, day, goal])
}
