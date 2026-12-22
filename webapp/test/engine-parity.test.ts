import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { estimateAdaptiveTdee } from '../src/engine/adaptiveTdee'
import { loggingStreak, summarizeWeek, weeklyWeightChange } from '../src/engine/dailyHabits'
import type { DayKey } from '../src/engine/days'
import {
  type Difficulty,
  type Exercise,
  type PreviousSession,
  recommendWorkoutRoutine,
  type SetReps,
  suggestProgressiveOverload,
  type WorkoutLevel,
  WorkoutNotFoundError,
  type WorkoutSplit,
} from '../src/engine/fitness'
import { estimateMacroTargets } from '../src/engine/macroSplit'
import { roundLikePython } from '../src/engine/numbers'
import { calculateNutritionTargets, NutritionTargetError } from '../src/engine/nutritionTargets'
import { type Gender, type NutritionGoal, ProfileError } from '../src/engine/profile'
import { DartRandom } from '../src/engine/random'
import { type Language, parseVnFoodData } from '../src/engine/vnFood'
import { generateVnMealPlan, parseMealPlanTags } from '../src/engine/vnMealPlanner'

// The answers of the Dart engine, from tool/web/engine_parity.dart. Every
// comparison is exact, down to the last bit of a double.

const root = new URL('../../', import.meta.url)
const asset = (path: string) => readFileSync(new URL(`assets/data/${path}`, root), 'utf8')

interface History {
  today: DayKey
  days: [DayKey, number, number][]
  weights: [DayKey, number][]
}

interface Fixture {
  random: { seed: number; ints: number[]; shuffled: number[] }[]
  rounding: [number, number, number][]
  targets: {
    input: {
      age: number
      gender: Gender
      height: number
      weight: number
      activity_level: number
      goal: NutritionGoal
      calorie_override: number | null
      protein_override: number | null
    }
    output?: object
    macros?: number[]
    issue?: string
    invalid?: true
  }[]
  plans: {
    goal: NutritionGoal
    weight: number
    calories: number
    protein: number
    seed: number
    language: Language
    plan?: object
    meals: string[]
    totals: number[]
  }[]
  workouts: { split: WorkoutSplit; level: WorkoutLevel; minutes: number; output?: object; notFound?: true }[]
  overload: {
    weight: number
    reps: SetReps
    difficulty: Difficulty
    previous: PreviousSession | null
    two_session_rule: boolean
    output: object
  }[]
  habits: (History & { trained: DayKey[]; streak: number; change: unknown; week: unknown[] })[]
  tdee: (History & { output: unknown[] })[]
}

const fixture = JSON.parse(readFileSync(new URL('fixtures/engine-parity.json', import.meta.url), 'utf8')) as Fixture

describe('the TypeScript engine answers as the Dart engine does', () => {
  test('seeded random numbers', () => {
    expect(fixture.random.length).toBeGreaterThan(5)
    for (const { seed, ints, shuffled } of fixture.random) {
      const random = new DartRandom(seed)
      expect([2, 3, 7, 10, 16, 91, 1000, 2 ** 31, 6, 5].map((max) => random.nextInt(max))).toEqual(ints)
      expect(random.shuffle(Array.from({ length: 12 }, (_, i) => i))).toEqual(shuffled)
    }
  })

  test('rounding', () => {
    for (const [value, digits, expected] of fixture.rounding) {
      expect(roundLikePython(value, digits), `${value} to ${digits}`).toBe(expected)
    }
  })

  test('daily targets', () => {
    const kinds = { output: 0, issue: 0, invalid: 0 }
    for (const { input, output, macros, issue } of fixture.targets) {
      const calculate = () =>
        calculateNutritionTargets({
          age: input.age,
          gender: input.gender,
          height: input.height,
          weight: input.weight,
          activityLevel: input.activity_level,
          goal: input.goal,
          calorieOverride: input.calorie_override,
          proteinOverride: input.protein_override,
        })
      if (output) {
        kinds.output++
        const targets = calculate()
        expect(targets).toEqual(output)
        const split = estimateMacroTargets(targets.target_calories, targets.protein_target)
        expect([split.carbs, split.protein, split.fat]).toEqual(macros)
      } else if (issue) {
        kinds.issue++
        expect(calculate).toThrow(expect.objectContaining({ issue }) as NutritionTargetError)
      } else {
        kinds.invalid++
        expect(calculate).toThrow(ProfileError)
      }
    }
    expect(Math.min(...Object.values(kinds)), JSON.stringify(kinds)).toBeGreaterThan(0)
  })

  test('meal plans: same seed, same dishes, grams, nutrition and search', () => {
    const food = parseVnFoodData({
      components: asset('vn_food/components.csv'),
      dishes: asset('vn_food/dishes.csv'),
      dishNames: asset('vn_food/dish_names.csv'),
      variants: asset('vn_food/food_variants.csv'),
    })
    const tags = parseMealPlanTags(asset('vn_food/meal_plan.csv'))
    expect(fixture.plans.length).toBeGreaterThan(100)
    for (const expected of fixture.plans) {
      const { time, ...plan } = generateVnMealPlan(food, tags, {
        dailyCalories: expected.calories,
        proteinTarget: expected.protein,
        bodyWeightKg: expected.weight,
        goal: expected.goal,
        seed: expected.seed,
        language: expected.language,
      })
      expect(time).toBeGreaterThanOrEqual(0)
      const meals = Object.values(plan.meals).map((meal) =>
        [
          ...meal.items.map((item) => `${item.code} ${item.portion_g}`),
          `${meal.search.nodes}/${meal.search.pruned}`,
        ].join(', '),
      )
      expect(meals, `seed ${expected.seed}`).toEqual(expected.meals)
      expect([plan.total_calo, plan.total_protein]).toEqual(expected.totals)
      if (expected.plan) expect(plan).toEqual(expected.plan)
    }
  })

  test('workout routines', () => {
    const { exercises } = JSON.parse(asset('recommendations.json')) as { exercises: Exercise[] }
    for (const { split, level, minutes, output } of fixture.workouts) {
      const recommend = () => recommendWorkoutRoutine(exercises, split, level, minutes)
      if (output) expect(recommend()).toEqual(output)
      else expect(recommend).toThrow(WorkoutNotFoundError)
    }
  })

  test('progressive overload', () => {
    const actions = new Set<string>()
    for (const expected of fixture.overload) {
      const suggestion = suggestProgressiveOverload({
        exerciseName: 'Bench',
        currentWeight: expected.weight,
        reps: expected.reps,
        difficulty: expected.difficulty,
        twoSessionRule: expected.two_session_rule,
        previousSession: expected.previous,
      })
      actions.add(suggestion.action)
      expect(suggestion).toEqual(expected.output)
    }
    expect(actions.size).toBe(7)
  })

  const weights = (history: History) => history.weights.map(([day, kg]) => ({ day, kg }))

  test('streak, week and weight change', () => {
    for (const expected of fixture.habits) {
      const dailyTotals = new Map(
        expected.days.map(([day, calories, protein]) => [day, { calories, protein, carbs: 0, fat: 0 }]),
      )
      expect(loggingStreak(dailyTotals.keys(), expected.today)).toBe(expected.streak)
      const change = weeklyWeightChange(weights(expected))
      expect(change && [change.kg, change.since]).toEqual(expected.change)
      const week = summarizeWeek({
        dailyTotals,
        trainedDays: expected.trained,
        weights: weights(expected),
        today: expected.today,
      })
      expect([
        week.loggedDays,
        week.averageCalories,
        week.averageProtein,
        week.trainingDays,
        week.weightChange?.kg ?? null,
      ]).toEqual(expected.week)
    }
  })

  test('TDEE measured from the diary', () => {
    let ready = 0
    for (const expected of fixture.tdee) {
      const result = estimateAdaptiveTdee({
        dailyCalories: new Map(expected.days.map(([day, calories]) => [day, calories])),
        weights: weights(expected),
        formulaTdee: 2300,
        today: expected.today,
      })
      if (result.tdee !== null) ready++
      expect([
        result.tdee,
        result.averageIntake,
        result.weeklyChangeKg,
        result.loggedDays,
        result.weighIns,
        result.weighInSpanDays,
        result.plausible,
      ]).toEqual(expected.output)
    }
    expect(ready).toBeGreaterThan(5)
  })
})
