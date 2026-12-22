import { compareText, roundLikePython, tryParseNumber } from './numbers'

export const workoutSplits = ['Push', 'Pull', 'Legs', 'Core'] as const
export type WorkoutSplit = (typeof workoutSplits)[number]
export const workoutLevels = ['Beginner', 'Intermediate', 'Pro'] as const
export type WorkoutLevel = (typeof workoutLevels)[number]
export const difficulties = ['Easy', 'Moderate', 'Hard', 'Failure'] as const
export type Difficulty = (typeof difficulties)[number]

export const workoutExerciseLimits: Record<WorkoutLevel, number> = { Beginner: 5, Intermediate: 7, Pro: 9 }
const splitMuscles: Record<WorkoutSplit, readonly string[]> = {
  Push: ['Chest', 'Shoulders', 'Triceps'],
  Pull: ['Back', 'Biceps', 'Lats', 'Forearms', 'Traps'],
  Legs: ['Quadriceps', 'Hamstrings', 'Calves', 'Glutes', 'Adductors', 'Abductors'],
  Core: ['Abdominals'],
}
const levelRanks: Record<string, number> = { beginner: 0, intermediate: 1, pro: 2 }

export interface Exercise {
  name: string
  muscle_group: string
  equipment: string
  level: string
  estimated_time_mins?: number | string
}

export interface RoutineExercise {
  name: string
  muscle_group: string
  equipment: string
  level: string
  estimated_time_mins: number
  score: number
}

/** Snake case: saved as is in workout_plan_history.exercises_json. */
export interface WorkoutRoutine {
  status: 'success'
  message: string
  target_time: number
  estimated_time: number
  remaining_time: number
  total_exercises: number
  exercise_limit: number
  requested_level: WorkoutLevel
  used_levels: string[]
  level_fallback_used: boolean
  note: string
  data: RoutineExercise[]
}

export class WorkoutNotFoundError extends Error {}

export function estimateExerciseTime(equipment: string): number {
  const normalized = equipment.toLowerCase()
  if (normalized.includes('barbell')) return 12
  if (normalized.includes('machine') || normalized.includes('dumbbell')) return 10
  return 7
}

/** Picks exercises for a split, taking turns between its muscles. */
export function recommendWorkoutRoutine(
  exercises: readonly Exercise[],
  targetSplit: WorkoutSplit,
  targetLevel: WorkoutLevel,
  availableTimeMins = 45,
): WorkoutRoutine {
  const muscles = splitMuscles[targetSplit]
  const limit = workoutExerciseLimits[targetLevel]
  if (!muscles || !limit) throw new RangeError('Unknown workout split or level.')
  if (!(availableTimeMins >= 15 && availableTimeMins <= 180)) {
    throw new RangeError('Available workout time must be between 15 and 180 minutes.')
  }
  const targetRank = levelRanks[targetLevel.toLowerCase()]!
  const candidates: { index: number; muscle: string; row: RoutineExercise }[] = []
  exercises.forEach((exercise, index) => {
    const { name, muscle_group, equipment, level } = exercise
    const muscle = muscle_group.toLowerCase()
    if (!muscles.some((target) => muscle.includes(target.toLowerCase()))) return
    const rank = levelRanks[level.trim().toLowerCase()]
    // Never two levels up: a Beginner routine gets no Pro exercise, even when
    // one is the only thing that fits the time left (CR-P2).
    if (rank !== undefined && rank - targetRank > 1) return
    let score = rank === undefined ? 0 : Math.max(0, 6 - Math.abs(rank - targetRank) * 3)
    if (/barbell|dumbbell/.test(equipment.toLowerCase())) score += 2
    const minutes = tryParseNumber(exercise.estimated_time_mins)
    const estimated_time_mins = minutes !== null && minutes > 0 ? Math.trunc(minutes) : estimateExerciseTime(equipment)
    candidates.push({ index, muscle, row: { name, muscle_group, equipment, level, estimated_time_mins, score } })
  })
  if (candidates.length === 0) throw new WorkoutNotFoundError(`No exercises for the ${targetSplit} split.`)
  candidates.sort(
    (a, b) =>
      b.row.score - a.row.score ||
      a.row.estimated_time_mins - b.row.estimated_time_mins ||
      compareText(a.row.name, b.row.name) ||
      a.index - b.index,
  )
  const queues = muscles.map((muscle) => candidates.filter((c) => c.muscle.includes(muscle.toLowerCase())).values())
  const usedNames = new Set<string>()
  const routine: RoutineExercise[] = []
  let usedMinutes = 0
  for (let added = true; added && routine.length < limit; ) {
    added = false
    for (const queue of queues) {
      if (routine.length >= limit) break
      for (let next = queue.next(); !next.done; next = queue.next()) {
        const { row } = next.value
        const name = row.name.trim().toLowerCase()
        if (name === '' || usedNames.has(name)) continue
        // A later candidate may still fit even when the best score does not.
        if (usedMinutes + row.estimated_time_mins > availableTimeMins) continue
        routine.push(row)
        usedNames.add(name)
        usedMinutes += row.estimated_time_mins
        added = true
        break
      }
    }
  }
  if (routine.length === 0) throw new WorkoutNotFoundError('No exercises fit the requested time.')
  const remaining = Math.max(0, availableTimeMins - usedMinutes)
  const usedLevels = [...new Set(routine.map((row) => row.level))].sort(compareText)
  return {
    status: 'success',
    message: 'Workout plan generated successfully!',
    target_time: availableTimeMins,
    estimated_time: usedMinutes,
    remaining_time: remaining,
    total_exercises: routine.length,
    exercise_limit: limit,
    requested_level: targetLevel,
    used_levels: usedLevels,
    level_fallback_used: usedLevels.some((level) => level.toLowerCase() !== targetLevel.toLowerCase()),
    note:
      remaining > 0 ? 'Remaining time can be used for warm-up, rest between sets, cool-down or cardio.' : '',
    data: routine,
  }
}

export type SetReps = readonly [number, number, number]

export interface PreviousSession {
  weight: number
  reps: SetReps
  difficulty: string
}

export const overloadActions = [
  'increase_weight',
  'confirm_increase',
  'maintain_weight',
  'increase_reps',
  'decrease_weight',
  'increase_reps_bodyweight',
  'decrease_reps_bodyweight',
] as const
export type OverloadAction = (typeof overloadActions)[number]

/** Stored English texts; the interface translates by action. */
const overloadMessages: Record<OverloadAction, string> = {
  increase_reps_bodyweight:
    'Completed 3x12 without added load. Add 2 reps per set next session, or move to a harder variation.',
  confirm_increase:
    'First comfortable 3x12 at this load. Repeat it once more; if it is comfortable again, add 2.5kg.',
  increase_weight:
    'Completed 3x12 with manageable difficulty. Increase the load by 2.5kg next session and restart within the 8-12 rep range.',
  maintain_weight:
    'Completed 3x12, but effort was high. Keep the same load for one more session before increasing it.',
  decrease_reps_bodyweight:
    'Performance fell below the target rep range. Aim for 8 clean reps per set, or use an easier variation.',
  decrease_weight:
    'Performance fell below the target rep range. Reduce the load by 2.5kg and prioritize controlled technique.',
  increase_reps: 'Keep the same load and try to add reps until all three sets reach 12 reps.',
}

export interface OverloadSuggestion {
  current_weight: number
  set_1_reps: number
  set_2_reps: number
  set_3_reps: number
  total_reps: number
  difficulty: Difficulty
  target_sets: 3
  rep_range_min: 8
  rep_range_max: 12
  next_weight: number
  next_rep_target: number
  action: OverloadAction
  message: string
}

/**
 * Suggests the next session for one exercise from 3 working sets. Loads move
 * in 2.5 kg steps. With twoSessionRule the load only goes up after two
 * comfortable 3x12 sessions in a row at the same load. Bodyweight work (0 kg)
 * progresses by reps instead.
 */
export function suggestProgressiveOverload(input: {
  exerciseName: string
  currentWeight: number
  reps: SetReps
  difficulty: Difficulty
  twoSessionRule?: boolean
  previousSession?: PreviousSession | null
}): OverloadSuggestion {
  const { exerciseName, currentWeight, reps, difficulty, twoSessionRule = false, previousSession = null } = input
  const nameLength = [...exerciseName].length
  if (nameLength < 1 || nameLength > 200) throw new RangeError('Exercise name must have 1 to 200 characters.')
  if (!(currentWeight >= 0 && currentWeight <= 1000)) throw new RangeError('Weight must be 0 to 1000 kg.')
  if (reps.length !== 3 || reps.some((count) => !Number.isInteger(count) || count < 0 || count > 30)) {
    throw new RangeError('Three sets of 0 to 30 reps are required.')
  }
  if (!difficulties.includes(difficulty)) throw new RangeError('Unknown difficulty.')

  const completed = reps.every((count) => count >= 12)
  const belowMinimum = reps.some((count) => count < 8)
  const bodyweight = currentWeight === 0
  let nextWeight = currentWeight
  let nextReps = 12
  let action: OverloadAction
  if (completed && (difficulty === 'Easy' || difficulty === 'Moderate')) {
    if (bodyweight) {
      nextReps = Math.min(30, Math.max(...reps) + 2)
      action = 'increase_reps_bodyweight'
    } else if (twoSessionRule && !comfortableAtTarget(previousSession, currentWeight)) {
      action = 'confirm_increase'
    } else {
      nextWeight += 2.5
      nextReps = 8
      action = 'increase_weight'
    }
  } else if (completed) {
    // Hard, or failure only on the last reps: the target was met.
    action = 'maintain_weight'
  } else if (difficulty === 'Failure' || belowMinimum) {
    nextReps = 8
    if (bodyweight) action = 'decrease_reps_bodyweight'
    else {
      nextWeight = Math.max(0, currentWeight - 2.5)
      action = 'decrease_weight'
    }
  } else action = 'increase_reps'

  return {
    current_weight: roundLikePython(currentWeight),
    set_1_reps: reps[0],
    set_2_reps: reps[1],
    set_3_reps: reps[2],
    total_reps: reps[0] + reps[1] + reps[2],
    difficulty,
    target_sets: 3,
    rep_range_min: 8,
    rep_range_max: 12,
    next_weight: roundLikePython(nextWeight),
    next_rep_target: nextReps,
    action,
    message: overloadMessages[action],
  }
}

const comfortableAtTarget = (session: PreviousSession | null, weight: number) =>
  session !== null &&
  Math.abs(session.weight - weight) < 0.01 &&
  session.reps.every((count) => count >= 12) &&
  (session.difficulty === 'Easy' || session.difficulty === 'Moderate')
