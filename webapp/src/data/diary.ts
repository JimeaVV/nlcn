import { waterMaxMl } from '../engine/dailyHabits'
import { type DayKey, dayKey, isDayKey } from '../engine/days'
import type { WorkoutRoutine, WorkoutLevel, WorkoutSplit, OverloadSuggestion } from '../engine/fitness'
import { sumTotals, type Totals } from '../engine/macroSplit'
import type { NutritionTargets } from '../engine/nutritionTargets'
import { type UserProfile, validateProfile } from '../engine/profile'
import type { DiaryFood } from '../engine/vnFood'
import type { VnMealPlan } from '../engine/vnMealPlanner'
import type { Database, Draft } from './database'
import { type AllRows, type FavoriteRow, type FoodLogRow, type FoodValues, type ProfileRow, timestamp } from './schema'

// Everything the app writes, with the rules of database_service.dart.

export class InvalidEntryError extends Error {}

function check(ok: boolean, message: string): asserts ok {
  if (!ok) throw new InvalidEntryError(message)
}

const nextId = (rows: readonly { id: number }[]) => rows.reduce((max, row) => Math.max(max, row.id), 0) + 1
const today = () => dayKey(new Date())
const checkDay = (day: DayKey) => check(isDayKey(day) && day <= today(), 'A day up to today is required.')

function removeById(rows: { id: number }[], id: number): boolean {
  const index = rows.findIndex((row) => row.id === id)
  if (index >= 0) rows.splice(index, 1)
  return index >= 0
}

// Profile and weight

export const toProfile = (row: ProfileRow): UserProfile => ({
  age: row.age,
  gender: row.gender,
  height: row.height,
  weight: row.weight,
  activityLevel: row.activity_level,
  goal: row.goal,
  calorieOverride: row.calorie_override,
  proteinOverride: row.protein_override,
})

export const getProfile = (rows: Readonly<AllRows>): UserProfile | null => {
  const row = rows.user_profile.find((profile) => profile.id === 1)
  return row ? toProfile(row) : null
}

type WeightDraft = Draft<'user_profile' | 'weight_history'>
const weightTables = ['user_profile', 'weight_history'] as const

const latestWeight = (draft: WeightDraft) =>
  draft.weight_history.reduce<WeightDraft['weight_history'][number] | null>(
    (latest, row) => (latest && latest.recorded_date >= row.recorded_date ? latest : row),
    null,
  )

function putWeight(draft: WeightDraft, kg: number, day: DayKey, updated_at: string) {
  const row = draft.weight_history.find((entry) => entry.recorded_date === day)
  if (row) Object.assign(row, { weight_kg: kg, updated_at })
  else draft.weight_history.push({ id: nextId(draft.weight_history), recorded_date: day, weight_kg: kg, updated_at })
}

/** The profile's weight is always the newest weigh-in. */
function syncProfileWeight(draft: WeightDraft, updated_at: string) {
  const latest = latestWeight(draft)
  if (!latest) return
  for (const profile of draft.user_profile) Object.assign(profile, { weight: latest.weight_kg, updated_at })
}

export async function saveProfile(database: Database, profile: UserProfile, day = today()): Promise<void> {
  validateProfile(profile)
  checkDay(day)
  const now = timestamp()
  await database.change(weightTables, (draft) => {
    draft.user_profile = [
      {
        id: 1,
        age: profile.age,
        gender: profile.gender,
        height: profile.height,
        weight: profile.weight,
        activity_level: profile.activityLevel,
        goal: profile.goal,
        calorie_override: profile.calorieOverride,
        protein_override: profile.proteinOverride,
        updated_at: now,
      },
    ]
    // Saving a new goal must not invent a weigh-in: only a weight that
    // differs from the latest recorded one counts as measured today.
    const latest = latestWeight(draft)
    if (!latest || Math.abs(latest.weight_kg - profile.weight) >= 0.005) putWeight(draft, profile.weight, day, now)
    syncProfileWeight(draft, now)
  })
}

export async function saveWeight(database: Database, kg: number, day = today()): Promise<void> {
  check(kg > 0 && kg <= 500, 'Weight must be greater than 0 and at most 500 kg.')
  checkDay(day)
  const now = timestamp()
  await database.change(weightTables, (draft) => {
    putWeight(draft, kg, day, now)
    syncProfileWeight(draft, now)
  })
}

export const deleteWeight = (database: Database, id: number) =>
  database.change(weightTables, (draft) => {
    if (removeById(draft.weight_history, id)) syncProfileWeight(draft, timestamp())
  })

/** Newest first. */
export const weighIns = (rows: Readonly<AllRows>, limit = 90) =>
  [...rows.weight_history]
    .sort((a, b) => (a.recorded_date < b.recorded_date ? 1 : -1))
    .slice(0, limit)
    .map((row) => ({ id: row.id, day: row.recorded_date, kg: row.weight_kg }))

// Food diary

export type NewFood = Omit<FoodLogRow, 'id' | 'created_at'> & { created_at?: string }

export const scaleFood = (food: DiaryFood, grams: number): FoodValues => ({
  food_name: food.name.trim(),
  grams,
  calories: (food.kcal * grams) / 100,
  protein: (food.protein * grams) / 100,
  carbs: (food.carbs * grams) / 100,
  fat: (food.fat * grams) / 100,
})

export function checkFood(food: FoodValues): void {
  const length = [...food.food_name.trim()].length
  check(length >= 1 && length <= 200, 'A food name of 1 to 200 characters is required.')
  check(food.grams === null || (food.grams > 0 && food.grams <= 5000), 'Grams must be greater than 0, at most 5000.')
  check(food.calories >= 0 && food.calories <= 10000, 'Calories must be 0 to 10000.')
  for (const grams of [food.protein, food.carbs, food.fat]) {
    check(grams >= 0 && grams <= 1000, 'Macronutrients must be 0 to 1000 g.')
  }
}

/** Adds all entries or none; returns their ids. */
export async function addFoods(database: Database, foods: readonly NewFood[]): Promise<number[]> {
  for (const food of foods) {
    checkFood(food)
    checkDay(food.logged_date)
    check(food.confidence === null || (food.confidence >= 0 && food.confidence <= 1), 'Confidence must be 0 to 1.')
  }
  return database.change(['food_log'], (draft) => {
    let id = nextId(draft.food_log)
    return foods.map((food) => {
      const { logged_date, meal, grams, calories, protein, carbs, fat, source, confidence } = food
      const created_at = food.created_at ?? timestamp()
      const food_name = food.food_name.trim()
      draft.food_log.push({
        id, logged_date, meal, food_name, grams, calories, protein, carbs, fat, source, confidence, created_at,
      }) // prettier-ignore
      return id++
    })
  })
}

/** Deletes entries and returns them, so the deletion can be undone. */
export const deleteFoods = (database: Database, ids: readonly number[]): Promise<FoodLogRow[]> =>
  database.change(['food_log'], (draft) => {
    const deleted = draft.food_log.filter((row) => ids.includes(row.id))
    draft.food_log = draft.food_log.filter((row) => !ids.includes(row.id))
    return deleted
  })

/** Puts deleted entries back in their old places. */
export const undeleteFoods = (database: Database, foods: readonly FoodLogRow[]) =>
  database.change(['food_log'], (draft) => {
    const taken = new Set(draft.food_log.map((row) => row.id))
    for (const food of foods) {
      const id = taken.has(food.id) ? nextId(draft.food_log) : food.id
      draft.food_log.push({ ...food, id })
    }
    draft.food_log.sort((a, b) => a.id - b.id)
  })

/** Swaps entries for changed ones and returns the old ones, so the change can be undone the same way. */
export async function replaceFoods(database: Database, ids: readonly number[], foods: readonly FoodLogRow[]): Promise<FoodLogRow[]> {
  for (const food of foods) checkFood(food)
  return database.change(['food_log'], (draft) => {
    const old = draft.food_log.filter((row) => ids.includes(row.id))
    draft.food_log = [...draft.food_log.filter((row) => !ids.includes(row.id)), ...foods].sort((a, b) => a.id - b.id)
    return old
  })
}

export const foodsOn = (rows: Readonly<AllRows>, day: DayKey) =>
  rows.food_log.filter((row) => row.logged_date === day).sort((a, b) => a.id - b.id)

/** The latest entry of each food, newest first. */
export function recentFoods(rows: Readonly<AllRows>, limit = 8): FoodLogRow[] {
  const latest = new Map<string, FoodLogRow>()
  for (const row of [...rows.food_log].sort((a, b) => b.id - a.id)) {
    if (!latest.has(row.food_name)) latest.set(row.food_name, row)
    if (latest.size === limit) break
  }
  return [...latest.values()]
}

/** Totals per day, by day; days with nothing logged are missing. */
export function dailyTotals(rows: Readonly<AllRows>, from: DayKey, to: DayKey): Map<DayKey, Totals> {
  const days = Map.groupBy(
    rows.food_log.filter((row) => row.logged_date >= from && row.logged_date <= to),
    (row) => row.logged_date,
  )
  return new Map([...days].sort(([a], [b]) => (a < b ? -1 : 1)).map(([day, foods]) => [day, sumTotals(foods)]))
}

/** Stars a food by name; starring the name again keeps the newer portion. */
export async function addFavorite(database: Database, food: FoodValues): Promise<void> {
  checkFood(food)
  const { grams, calories, protein, carbs, fat } = food
  const food_name = food.food_name.trim()
  await database.change(['favorite_food'], (draft) => {
    const id = nextId(draft.favorite_food)
    draft.favorite_food = draft.favorite_food.filter((row) => row.food_name !== food_name)
    draft.favorite_food.push({ id, food_name, grams, calories, protein, carbs, fat, created_at: timestamp() })
  })
}

export const removeFavorite = (database: Database, name: string) =>
  database.change(['favorite_food'], (draft) => {
    draft.favorite_food = draft.favorite_food.filter((row) => row.food_name !== name.trim())
  })

export const favorites = (rows: Readonly<AllRows>, language: string): FavoriteRow[] => {
  const { compare } = new Intl.Collator(language)
  return [...rows.favorite_food].sort((a, b) => compare(a.food_name, b.food_name))
}

// Water

export const waterOn = (rows: Readonly<AllRows>, day: DayKey) =>
  rows.water_log.find((row) => row.logged_date === day)?.ml ?? 0

/** Adds millilitres (negative to remove) to what is stored, so quick taps add up. */
export const addWater = (database: Database, day: DayKey, delta: number) => writeWater(database, day, (ml) => ml + Math.round(delta))

/** Fills up to an amount, however often it is tapped. */
export const setWater = (database: Database, day: DayKey, ml: number) => writeWater(database, day, () => ml)

const writeWater = (database: Database, day: DayKey, change: (ml: number) => number): Promise<number> =>
  database.change(['water_log'], (draft) => {
    const updated_at = timestamp()
    const row = draft.water_log.find((entry) => entry.logged_date === day)
    const ml = Math.min(waterMaxMl, Math.max(0, change(row?.ml ?? 0)))
    if (row) Object.assign(row, { ml, updated_at })
    else draft.water_log.push({ logged_date: day, ml, updated_at })
    return ml
  })

// Plans and training

/** The whole answer is stored, in the shape the Android app reads back. */
export const saveMealPlan = (database: Database, targets: NutritionTargets, plan: VnMealPlan): Promise<number> =>
  database.change(['meal_plan_history'], (draft) => {
    const id = nextId(draft.meal_plan_history)
    draft.meal_plan_history.push({
      id,
      target_calories: targets.target_calories,
      protein_target: plan.protein_target,
      total_calories: plan.total_calo,
      total_protein: plan.total_protein,
      total_carb: plan.total_carb,
      total_fat: plan.total_fat,
      plan_json: JSON.stringify({
        status: 'success',
        message: 'Diet plan generated on this device.',
        ...targets,
        data: plan,
      }),
      created_at: timestamp(),
    })
    return id
  })

export const saveWorkoutPlan = (
  database: Database,
  split: WorkoutSplit,
  level: WorkoutLevel,
  routine: WorkoutRoutine,
): Promise<number> =>
  database.change(['workout_plan_history'], (draft) => {
    const id = nextId(draft.workout_plan_history)
    draft.workout_plan_history.push({
      id,
      split,
      level,
      target_time: routine.target_time,
      estimated_time: routine.estimated_time,
      exercises_json: JSON.stringify(routine),
      created_at: timestamp(),
    })
    return id
  })

export const saveWorkoutLog = (
  database: Database,
  exerciseName: string,
  suggestion: OverloadSuggestion,
): Promise<number> =>
  database.change(['workout_logs'], (draft) => {
    const id = nextId(draft.workout_logs)
    draft.workout_logs.push({
      id,
      exercise_name: exerciseName,
      weight_kg: suggestion.current_weight,
      set_1_reps: suggestion.set_1_reps,
      set_2_reps: suggestion.set_2_reps,
      set_3_reps: suggestion.set_3_reps,
      difficulty: suggestion.difficulty,
      suggested_weight: suggestion.next_weight,
      suggested_reps: suggestion.next_rep_target,
      action: suggestion.action,
      suggestion_message: suggestion.message,
      performed_at: timestamp(),
    })
    return id
  })

const historyTables = ['meal_plan_history', 'workout_plan_history', 'workout_logs'] as const
export type HistoryTable = (typeof historyTables)[number]

export const deleteHistory = (database: Database, table: HistoryTable, id: number) =>
  database.change([table], (draft) => removeById(draft[table], id))

/** Plans and training only; the diary, weight and profile stay. */
export const clearHistory = (database: Database) =>
  database.change(historyTables, (draft) => {
    for (const table of historyTables) draft[table] = []
  })
