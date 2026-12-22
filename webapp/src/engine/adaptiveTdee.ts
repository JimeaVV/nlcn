import type { WeighIn } from './dailyHabits'
import { addDays, type DayKey, dayNumber } from './days'

/** Energy in one kilogram of body weight change: a common approximation. */
const kcalPerKgBodyWeight = 7700

export const adaptiveTdeeRules = {
  windowDays: 28,
  /** Days with food logged, each at least minDayCalories. */
  minLoggedDays: 10,
  minWeighIns: 3,
  /** Days between the first and the last weigh-in. */
  minWeighInSpanDays: 10,
  /** A day logged below this is taken as incomplete and left out. */
  minDayCalories: 500,
}

export interface AdaptiveTdee {
  /** Null until there is enough data. */
  tdee: number | null
  averageIntake: number
  weeklyChangeKg: number
  loggedDays: number
  weighIns: number
  weighInSpanDays: number
  /** False when far from the formula, usually from days not logged in full. */
  plausible: boolean
}

/**
 * TDEE measured from the diary and the weigh-ins over the window ending
 * today: average intake minus the energy in the weight trend. The trend is a
 * least-squares line, so one heavy or light morning moves it little.
 */
export function estimateAdaptiveTdee(input: {
  dailyCalories: ReadonlyMap<DayKey, number>
  weights: readonly WeighIn[]
  formulaTdee: number
  today: DayKey
}): AdaptiveTdee {
  const rules = adaptiveTdeeRules
  const start = addDays(input.today, 1 - rules.windowDays)
  const inWindow = (day: DayKey) => day >= start && day <= input.today
  const intake = [...input.dailyCalories]
    .filter(([day, kcal]) => inWindow(day) && kcal >= rules.minDayCalories)
    .map(([, kcal]) => kcal)
  const points = input.weights
    .filter((weight) => inWindow(weight.day))
    .map((weight) => [dayNumber(weight.day) - dayNumber(start), weight.kg] as const)
    .sort((a, b) => a[0] - b[0])

  const averageIntake = intake.length === 0 ? 0 : intake.reduce((a, b) => a + b) / intake.length
  const span = points.length < 2 ? 0 : points.at(-1)![0] - points[0]![0]
  const slope = points.length < 2 ? 0 : slopePerDay(points)
  const enough =
    intake.length >= rules.minLoggedDays && points.length >= rules.minWeighIns && span >= rules.minWeighInSpanDays
  const tdee = enough ? averageIntake - slope * kcalPerKgBodyWeight : null
  return {
    tdee,
    averageIntake,
    weeklyChangeKg: slope * 7,
    loggedDays: intake.length,
    weighIns: points.length,
    weighInSpanDays: span,
    plausible:
      tdee !== null &&
      tdee >= 1000 &&
      tdee <= 6000 &&
      tdee >= input.formulaTdee * 0.7 &&
      tdee <= input.formulaTdee * 1.4,
  }
}

function slopePerDay(points: ReadonlyArray<readonly [number, number]>): number {
  const mean = (index: 0 | 1) => points.map((point) => point[index]).reduce((a, b) => a + b) / points.length
  const meanX = mean(0)
  const meanY = mean(1)
  let numerator = 0
  let denominator = 0
  for (const [x, y] of points) {
    numerator += (x - meanX) * (y - meanY)
    denominator += (x - meanX) * (x - meanX)
  }
  return denominator === 0 ? 0 : numerator / denominator
}
