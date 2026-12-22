import { type AllRows, backupApp, emptyRows, mealSlots, schemaVersion, type TableName, tableNames } from '../../data/schema'
import { readBackup } from '../../data/backup'
import { checkFood, toProfile } from '../../data/diary'
import { waterMaxMl } from '../../engine/dailyHabits'
import { addDays, type DayKey, isDayKey } from '../../engine/days'
import { validateProfile } from '../../engine/profile'

// Looking into a backup before it replaces anything. readBackup checks the
// shape as SQLite does on Android; here the values are held to what the app's
// own forms accept, so that a hand-edited file cannot bring in a 900 kg weigh-in.

export type FileProblem = 'big' | 'notBackup' | 'newer' | 'damaged'
export class FileError extends Error {
  constructor(readonly problem: FileProblem) {
    super(`Backup refused: ${problem}`)
  }
}

export interface Preview {
  /** Only the usable rows. */
  rows: AllRows
  /** Local time without a zone, or null when the file does not say. */
  exportedAt: string | null
  /** Rows left out because of impossible values. */
  skipped: Partial<Record<TableName, number>>
}

/** Years of logging are a few MB. */
export const maxFileBytes = 50 * 1024 * 1024

export function previewBackup(text: string, today: DayKey): Preview {
  let file: Record<string, unknown>
  try {
    file = JSON.parse(text.replace(/^\uFEFF/, '')) as typeof file
  } catch {
    throw new FileError('notBackup')
  }
  if (typeof file !== 'object' || file === null || file['app'] !== backupApp) throw new FileError('notBackup')
  if (Number.isInteger(file['schema']) && (file['schema'] as number) > schemaVersion) throw new FileError('newer')
  let all: AllRows
  try {
    all = readBackup(text)
  } catch {
    throw new FileError('damaged')
  }
  const rows = emptyRows()
  const skipped: Preview['skipped'] = {}
  // A file made just after midnight further east is dated tomorrow here.
  const last = addDays(today, 1)
  for (const name of tableNames) {
    const fits = usable[name] as (row: never, last: DayKey) => boolean
    const kept = (all[name] as never[]).filter((row) => fits(row, last))
    rows[name] = kept as never
    const lost = all[name].length - kept.length
    if (lost > 0) skipped[name] = lost
  }
  const at = file['exported_at']
  return { rows, exportedAt: typeof at === 'string' && isTime(at) ? at : null, skipped }
}

const isTime = (text: string) => isDayKey(text.slice(0, 10)) && !Number.isNaN(Date.parse(text))
const isDay = (day: string, last: DayKey) => isDayKey(day) && day >= '1900-01-01' && day <= last
const amount = (value: number) => value >= 0 && value <= 100_000
const passes = (check: () => void) => {
  try {
    check()
    return true
  } catch {
    return false
  }
}
/** The screens read these back; the lists they need must be there. */
const isJson = (text: string) => passes(() => {
  const value: unknown = JSON.parse(text)
  if (typeof value !== 'object' || value === null) throw new Error()
}) // prettier-ignore

const usable: { [Name in TableName]: (row: AllRows[Name][number], last: DayKey) => boolean } = {
  // The app has one profile, number 1.
  user_profile: (row) => row.id === 1 && passes(() => validateProfile(toProfile(row))),
  weight_history: (row, last) => isDay(row.recorded_date, last) && row.weight_kg > 0 && row.weight_kg <= 500,
  meal_plan_history: (row) =>
    isTime(row.created_at) &&
    isJson(row.plan_json) &&
    [row.target_calories, row.protein_target, row.total_calories, row.total_protein, row.total_carb, row.total_fat].every(amount),
  workout_plan_history: (row) =>
    isTime(row.created_at) && isJson(row.exercises_json) && amount(row.target_time) && amount(row.estimated_time),
  workout_logs: (row) =>
    isTime(row.performed_at) &&
    row.exercise_name.trim() !== '' &&
    [row.weight_kg, row.suggested_weight, row.suggested_reps, row.set_1_reps, row.set_2_reps, row.set_3_reps].every(amount),
  food_log: (row, last) =>
    isDay(row.logged_date, last) &&
    mealSlots.includes(row.meal) &&
    (row.confidence === null || (row.confidence >= 0 && row.confidence <= 1)) &&
    passes(() => checkFood(row)),
  favorite_food: (row) => passes(() => checkFood(row)),
  water_log: (row, last) => isDay(row.logged_date, last) && row.ml >= 0 && row.ml <= waterMaxMl,
}

export const isEmpty = (rows: Readonly<AllRows>) => tableNames.every((name) => rows[name].length === 0)

/** First and last day with food, weight or water. */
export function daysCovered(rows: Readonly<AllRows>): { from: DayKey; to: DayKey } | null {
  const days = [
    ...rows.food_log.map((row) => row.logged_date),
    ...rows.weight_history.map((row) => row.recorded_date),
    ...rows.water_log.map((row) => row.logged_date),
  ].sort()
  return days.length === 0 ? null : { from: days[0]!, to: days.at(-1)! }
}
