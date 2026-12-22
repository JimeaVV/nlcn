import { addDays, type DayKey, dayNumber } from './days'
import type { Totals } from './macroSplit'

/** A common everyday reference for drinking water, not a prescription. */
export const waterTargetMl = 2000
export const waterGlassMl = 250
export const waterMaxMl = 10000

export interface WeighIn {
  day: DayKey
  kg: number
}

/**
 * Days in a row with food logged, ending today. A today with nothing logged
 * yet does not break the streak: the day is not over.
 */
export function loggingStreak(loggedDays: Iterable<DayKey>, today: DayKey): number {
  const days = new Set(loggedDays)
  let cursor = days.has(today) ? today : addDays(today, -1)
  let streak = 0
  while (days.has(cursor)) {
    streak++
    cursor = addDays(cursor, -1)
  }
  return streak
}

export interface WeightChange {
  kg: number
  since: DayKey
}

/**
 * The latest weigh-in against the earlier one closest to a week before it
 * (the older one on a tie). The date is shown with the number, so a gap of 5
 * or 9 days is not passed off as exactly 7.
 */
export function weeklyWeightChange(weights: readonly WeighIn[]): WeightChange | null {
  if (weights.length < 2) return null
  const sorted = [...weights].sort((a, b) => dayNumber(a.day) - dayNumber(b.day))
  const latest = sorted.pop()!
  const weekBefore = dayNumber(latest.day) - 7
  const distance = (entry: WeighIn) => Math.abs(dayNumber(entry.day) - weekBefore)
  const best = sorted.reduce((a, b) => (distance(b) < distance(a) ? b : a))
  return { kg: latest.kg - best.kg, since: best.day }
}

export interface WeekSummary {
  loggedDays: number
  /** Averages are over the logged days only. */
  averageCalories: number
  averageProtein: number
  trainingDays: number
  /** Null when nobody weighed in this week or nothing compares with it. */
  weightChange: WeightChange | null
}

/** The last seven days, today included. */
export function summarizeWeek(input: {
  dailyTotals: ReadonlyMap<DayKey, Totals>
  trainedDays: Iterable<DayKey>
  weights: readonly WeighIn[]
  today: DayKey
}): WeekSummary {
  const start = addDays(input.today, -6)
  const inWeek = (day: DayKey) => day >= start && day <= input.today
  const days = [...input.dailyTotals].filter(([day]) => inWeek(day)).map(([, totals]) => totals)
  const average = (value: (totals: Totals) => number) =>
    days.length === 0 ? 0 : days.map(value).reduce((a, b) => a + b) / days.length
  return {
    loggedDays: days.length,
    averageCalories: average((day) => day.calories),
    averageProtein: average((day) => day.protein),
    trainingDays: new Set([...input.trainedDays].filter(inWeek)).size,
    weightChange: input.weights.some((weight) => inWeek(weight.day)) ? weeklyWeightChange(input.weights) : null,
  }
}
