import type { DayKey } from '../engine/days'
import type { Difficulty, WorkoutLevel, WorkoutSplit } from '../engine/fitness'
import type { Gender, NutritionGoal } from '../engine/profile'

// Table and column names are those of the Android app's SQLite database
// (lib/services/database_service.dart), so a backup from one opens in the
// other. The app name and version below are part of that file format.
export const backupApp = 'optifit'
export const schemaVersion = 6

export const mealSlots = ['breakfast', 'lunch', 'dinner', 'snack'] as const
export type MealSlot = (typeof mealSlots)[number]
export type FoodLogSource = 'manual' | 'mealPlan' | 'camera'

export interface ProfileRow {
  id: number
  age: number
  gender: Gender
  height: number
  weight: number
  activity_level: number
  goal: NutritionGoal
  calorie_override: number | null
  protein_override: number | null
  updated_at: string
}

export interface WeightRow {
  id: number
  recorded_date: DayKey
  weight_kg: number
  updated_at: string
}

export interface MealPlanRow {
  id: number
  target_calories: number
  protein_target: number
  total_calories: number
  total_protein: number
  total_carb: number
  total_fat: number
  plan_json: string
  created_at: string
}

export interface WorkoutPlanRow {
  id: number
  split: WorkoutSplit
  level: WorkoutLevel
  target_time: number
  estimated_time: number
  exercises_json: string
  created_at: string
}

export interface WorkoutLogRow {
  id: number
  exercise_name: string
  weight_kg: number
  set_1_reps: number
  set_2_reps: number
  set_3_reps: number
  difficulty: Difficulty
  suggested_weight: number
  suggested_reps: number
  action: string
  suggestion_message: string
  performed_at: string
}

export interface FoodValues {
  food_name: string
  /** Null when the portion is unknown, e.g. a dish logged by calories. */
  grams: number | null
  calories: number
  protein: number
  carbs: number
  fat: number
}

export interface FoodLogRow extends FoodValues {
  id: number
  logged_date: DayKey
  meal: MealSlot
  source: FoodLogSource
  confidence: number | null
  created_at: string
}

export interface FavoriteRow extends FoodValues {
  id: number
  created_at: string
}

export interface WaterRow {
  logged_date: DayKey
  ml: number
  updated_at: string
}

export interface Tables {
  user_profile: ProfileRow
  weight_history: WeightRow
  meal_plan_history: MealPlanRow
  workout_plan_history: WorkoutPlanRow
  workout_logs: WorkoutLogRow
  food_log: FoodLogRow
  favorite_food: FavoriteRow
  water_log: WaterRow
}
export type TableName = keyof Tables

type ColumnType = 'integer' | 'real' | 'text'
interface Column {
  type: ColumnType
  nullable?: boolean
  default?: string
}
interface Table {
  key: 'id' | 'logged_date'
  /** A second column whose values may not repeat. */
  unique?: string
  columns: Record<string, Column>
}

const integer: Column = { type: 'integer' }
const real: Column = { type: 'real' }
const text: Column = { type: 'text' }
const optionalReal: Column = { type: 'real', nullable: true }
const foodValues = { food_name: text, grams: optionalReal, calories: real, protein: real, carbs: real, fat: real }

/** What SQLite checks on Android; a restore checks it here. */
export const tables: Record<TableName, Table> = {
  user_profile: {
    key: 'id',
    columns: {
      id: integer,
      age: integer,
      gender: text,
      height: real,
      weight: real,
      activity_level: real,
      goal: { type: 'text', default: 'maintain' },
      calorie_override: optionalReal,
      protein_override: optionalReal,
      updated_at: text,
    },
  },
  weight_history: {
    key: 'id',
    unique: 'recorded_date',
    columns: { id: integer, recorded_date: text, weight_kg: real, updated_at: text },
  },
  meal_plan_history: {
    key: 'id',
    columns: {
      id: integer,
      target_calories: real,
      protein_target: real,
      total_calories: real,
      total_protein: real,
      total_carb: real,
      total_fat: real,
      plan_json: text,
      created_at: text,
    },
  },
  workout_plan_history: {
    key: 'id',
    columns: {
      id: integer,
      split: text,
      level: text,
      target_time: integer,
      estimated_time: integer,
      exercises_json: text,
      created_at: text,
    },
  },
  workout_logs: {
    key: 'id',
    columns: {
      id: integer,
      exercise_name: text,
      weight_kg: real,
      set_1_reps: integer,
      set_2_reps: integer,
      set_3_reps: integer,
      difficulty: text,
      suggested_weight: real,
      suggested_reps: integer,
      action: text,
      suggestion_message: text,
      performed_at: text,
    },
  },
  food_log: {
    key: 'id',
    columns: {
      id: integer,
      logged_date: text,
      meal: text,
      ...foodValues,
      source: text,
      confidence: optionalReal,
      created_at: text,
    },
  },
  favorite_food: { key: 'id', unique: 'food_name', columns: { id: integer, ...foodValues, created_at: text } },
  water_log: { key: 'logged_date', columns: { logged_date: text, ml: integer, updated_at: text } },
}

export const tableNames = Object.keys(tables) as TableName[]
export type AllRows = { [Name in TableName]: Tables[Name][] }

export const emptyRows = (): AllRows =>
  Object.fromEntries(tableNames.map((name) => [name, []])) as unknown as AllRows

/** Local time without a zone, as the Android app writes: 2026-12-22T14:10:05.123 */
export function timestamp(date = new Date()): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, -1)
}
