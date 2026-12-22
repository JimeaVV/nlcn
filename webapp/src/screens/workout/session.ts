import { inputNumber, parseDecimal } from '../../app/format'
import type { WorkoutLogRow } from '../../data/schema'
import {
  type Difficulty,
  difficulties,
  type PreviousSession,
  type SetReps,
  type WorkoutLevel,
  workoutLevels,
  type WorkoutRoutine,
  type WorkoutSplit,
  workoutSplits,
} from '../../engine/fitness'
import { isRecord, localValue } from './local'

/** Sets as they are being done, kept until the exercise is logged. */
export interface Draft {
  load: string
  reps: [string, string, string]
  /** How many sets are behind us, in order. */
  done: number
  difficulty: Difficulty
  at: number
}

/** The workout on screen. */
export interface Session {
  /** What it was made with, not what the form shows now. */
  split: WorkoutSplit
  level: WorkoutLevel
  routine: WorkoutRoutine
  /** Its row among the saved workouts. */
  savedId: number | null
  drafts: Record<string, Draft>
}

const isText = (value: unknown): value is string => typeof value === 'string'
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

/** A stored workout, or null when something it needs is missing. */
export function readRoutine(stored: unknown): WorkoutRoutine | null {
  if (!isRecord(stored) || !Array.isArray(stored['data']) || stored['data'].length === 0) return null
  const sound = stored['data'].every(
    (row) => isRecord(row) && isText(row['name']) && isText(row['muscle_group']) && isText(row['equipment']) && isNumber(row['estimated_time_mins']),
  )
  const numbers = ['target_time', 'estimated_time', 'remaining_time'].every((key) => isNumber(stored[key]))
  return sound && numbers ? (stored as unknown as WorkoutRoutine) : null
}
export function parseRoutine(text: string): WorkoutRoutine | null {
  try {
    return readRoutine(JSON.parse(text))
  } catch {
    return null
  }
}

/** Yesterday's half-done sets are not today's. */
const draftLife = 12 * 3600_000
/** The app may wake up days later with the old sets still in memory. */
export const draftOf = (session: Session, name: string, now: number): Draft | undefined => {
  const draft = session.drafts[name]
  return draft && now - draft.at <= draftLife ? draft : undefined
}

export function readSession(stored: unknown, now: number): Session | null {
  if (!isRecord(stored)) return null
  const routine = readRoutine(stored['routine'])
  const split = workoutSplits.find((each) => each === stored['split'])
  const level = workoutLevels.find((each) => each === stored['level'])
  if (!routine || !split || !level) return null
  const drafts: Record<string, Draft> = {}
  for (const [name, draft] of Object.entries(isRecord(stored['drafts']) ? stored['drafts'] : {})) {
    if (!isRecord(draft) || !isNumber(draft['at']) || now - draft['at'] > draftLife) continue
    const { load, reps, done, difficulty } = draft
    if (!isText(load) || !Array.isArray(reps) || reps.length !== 3 || !reps.every(isText) || !isNumber(done)) continue
    if (difficulties.some((each) => each === difficulty)) drafts[name] = draft as unknown as Draft
  }
  return { split, level, routine, savedId: isNumber(stored['savedId']) ? stored['savedId'] : null, drafts }
}

export const session = localValue('macrorunner.session', (stored) => readSession(stored, Date.now()))

// Logs of one exercise, matched by its exact name

/** Newest first. */
export const newestFirst = (logs: readonly WorkoutLogRow[]) =>
  [...logs].sort((a, b) => (a.performed_at === b.performed_at ? b.id - a.id : a.performed_at < b.performed_at ? 1 : -1))

export const lastLog = (logs: readonly WorkoutLogRow[], name: string): WorkoutLogRow | undefined =>
  newestFirst(logs.filter((log) => log.exercise_name === name))[0]

export const repsOf = (log: WorkoutLogRow): SetReps => [log.set_1_reps, log.set_2_reps, log.set_3_reps]
export const previousOf = (log: WorkoutLogRow | undefined): PreviousSession | null =>
  log ? { weight: log.weight_kg, reps: repsOf(log), difficulty: log.difficulty } : null

/** What the fields start with: the advice of last time, else an empty load. */
export function startDraft(last: WorkoutLogRow | undefined, equipment: string, now: number): Draft {
  const reps = String(last?.suggested_reps ?? 12)
  const load = last ? inputNumber(last.suggested_weight) : equipment === 'Body Only' ? '0' : ''
  return { load, reps: [reps, reps, reps], done: 0, difficulty: 'Moderate', at: now }
}

export function readLoad(text: string): number | null {
  const load = parseDecimal(text)
  return load !== null && load >= 0 && load <= 1000 ? load : null
}
export function readReps(text: string): number | null {
  const reps = /^\d{1,3}$/.test(text.trim()) ? Number(text) : null
  return reps !== null && reps <= 30 ? reps : null
}

/** One step of 2.5 kg; the first step up from nothing is the empty bar. */
export function stepLoad(text: string, by: number, bar: number | null): string {
  const load = readLoad(text)
  if (load === null) return inputNumber(by > 0 ? (bar ?? by) : 0)
  return inputNumber(Math.min(1000, Math.max(0, load + by)))
}
export const stepReps = (text: string, by: number) => String(Math.min(30, Math.max(0, (readReps(text) ?? 12) + by)))

// Progress

export interface Progress {
  /** Newest first by last training. */
  exercises: string[]
  /** The first with two logs or more, else the first. */
  start: string | undefined
}
export function progressOf(logs: readonly WorkoutLogRow[]): Progress {
  const counts = new Map<string, number>()
  for (const log of newestFirst(logs)) counts.set(log.exercise_name, (counts.get(log.exercise_name) ?? 0) + 1)
  const exercises = [...counts.keys()]
  return { exercises, start: exercises.find((name) => counts.get(name)! > 1) ?? exercises[0] }
}
export const totalReps = (log: WorkoutLogRow) => log.set_1_reps + log.set_2_reps + log.set_3_reps
export const volume = (log: WorkoutLogRow) => Math.round(log.weight_kg * totalReps(log))
