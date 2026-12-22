import { readFileSync } from 'node:fs'
import { describe, expect, test, vi } from 'vitest'

vi.hoisted(() => {
  globalThis.matchMedia = (() => ({ matches: false, addEventListener() {} })) as unknown as typeof matchMedia
})

import { exerciseName } from '../src/app/exerciseNames'
import type { WorkoutLogRow } from '../src/data/schema'
import { recommendWorkoutRoutine } from '../src/engine/fitness'
import { platesFor } from '../src/screens/workout/plates'
import { readRest, secondsLeft, shifted } from '../src/screens/workout/restTime'
import {
  lastLog,
  parseRoutine,
  progressOf,
  readLoad,
  readReps,
  draftOf,
  readSession,
  startDraft,
  stepLoad,
  stepReps,
  volume,
} from '../src/screens/workout/session'

const log = (id: number, name: string, day: string, part: Partial<WorkoutLogRow> = {}): WorkoutLogRow => ({
  id,
  exercise_name: name,
  weight_kg: 40,
  set_1_reps: 12,
  set_2_reps: 11,
  set_3_reps: 10,
  difficulty: 'Moderate',
  suggested_weight: 42.5,
  suggested_reps: 8,
  action: 'increase_weight',
  suggestion_message: '',
  performed_at: `${day}T18:00:00.000`,
  ...part,
})

describe('plates', () => {
  test.each([
    [20, 20, [], 0],
    [42.5, 20, [10, 1.25], 0],
    [100, 20, [25, 15], 0],
    [140, 20, [25, 25, 10], 0],
    [61, 20, [20], 1],
    [22.5, 15, [2.5, 1.25], 0],
  ])('%d kg on a %d kg bar', (total, bar, side, missing) => expect(platesFor(total, bar)).toEqual({ side, missing }))
  test('a load lighter than the bar', () => expect(platesFor(17.5, 20)).toBeNull())
  test('what is loaded adds up for every step up to 300 kg', () => {
    for (let total = 20; total <= 300; total += 2.5) {
      const { side, missing } = platesFor(total, 20)!
      expect(20 + 2 * side.reduce((a, b) => a + b, 0) + missing).toBeCloseTo(total, 6)
      expect(missing).toBe(0)
    }
  })
})

describe('rest timer', () => {
  const start = { exercise: 'Row', endsAt: 90_000, seconds: 90, rang: false }
  test('counts from the clock, however long the phone slept', () => {
    expect(secondsLeft(start, 0)).toBe(90)
    expect(secondsLeft(start, 30_400)).toBe(60)
    expect(secondsLeft(start, 500_000)).toBe(0)
  })
  test('15 seconds either way, from 0 to 600', () => {
    expect(secondsLeft(shifted(start, 15, 30_000), 30_000)).toBe(75)
    expect(secondsLeft(shifted(start, -15, 80_000), 80_000)).toBe(0)
    expect(secondsLeft(shifted({ ...start, endsAt: 595_000 }, 15, 0), 0)).toBe(600)
  })
  test('more time also works after the end', () => {
    const more = shifted({ ...start, rang: true }, 15, 200_000)
    expect(more).toMatchObject({ endsAt: 215_000, seconds: 15, rang: false })
  })
  test('is read back after a reload, unless long over or damaged', () => {
    expect(readRest(JSON.parse(JSON.stringify(start)), 100_000)).toEqual(start)
    expect(readRest(start, 90_000 + 11 * 60_000)).toBeNull()
    expect(readRest({ exercise: 'Row' }, 0)).toBeNull()
    expect(readRest(null, 0)).toBeNull()
  })
})

describe('typed numbers', () => {
  test('load', () => {
    expect(readLoad('42,5')).toBe(42.5)
    expect(readLoad('0')).toBe(0)
    for (const bad of ['', 'x', '-1', '1000,5']) expect(readLoad(bad)).toBeNull()
  })
  test('reps', () => {
    expect(readReps('12')).toBe(12)
    for (const bad of ['', '31', '1,5', '-2']) expect(readReps(bad)).toBeNull()
  })
  test('steps', () => {
    expect(stepLoad('40', 2.5, 20)).toBe('42,5')
    expect(stepLoad('', 2.5, 20)).toBe('20')
    expect(stepLoad('', 2.5, null)).toBe('2,5')
    expect(stepLoad('1', -2.5, null)).toBe('0')
    expect(stepReps('30', 1)).toBe('30')
    expect(stepReps('', -1)).toBe('11')
  })
})

describe('sessions and logs', () => {
  const routine = recommendWorkoutRoutine(
    [{ name: 'Barbell Bench Press', muscle_group: 'Chest', equipment: 'Barbell', level: 'Beginner' }],
    'Push',
    'Beginner',
    45,
  )
  test('the fields start with the advice of the newest log of that exact name', () => {
    const logs = [log(1, 'Row', '2026-12-20'), log(2, 'Row', '2026-12-18', { suggested_weight: 99 }), log(3, 'Row ', '2026-12-21')]
    const last = lastLog(logs, 'Row')
    expect(last?.id).toBe(1)
    expect(startDraft(last, 'Barbell', 0)).toMatchObject({ load: '42,5', reps: ['8', '8', '8'], difficulty: 'Moderate', done: 0 })
    expect(startDraft(undefined, 'Barbell', 0)).toMatchObject({ load: '', reps: ['12', '12', '12'] })
    expect(startDraft(undefined, 'Body Only', 0).load).toBe('0')
  })
  test('a load of 61.25 kg comes back unchanged', () => {
    expect(readLoad(startDraft(log(1, 'Row', '2026-12-20', { suggested_weight: 61.25 }), 'Barbell', 0).load)).toBe(61.25)
  })
  test('a saved workout is read back, a damaged one is refused', () => {
    expect(parseRoutine(JSON.stringify(routine))).toEqual(routine)
    for (const bad of ['', '{}', '{"data":[]}', '{"data":[{"name":1}]}', JSON.stringify({ ...routine, target_time: null })]) {
      expect(parseRoutine(bad)).toBeNull()
    }
  })
  test('half-done sets survive a reload but not the night', () => {
    const draft = { load: '40', reps: ['12', '10', ''], done: 2, difficulty: 'Hard', at: 0 }
    const stored = { split: 'Push', level: 'Beginner', routine, savedId: 3, drafts: { a: draft, b: { load: 4 } } }
    expect(readSession(stored, 3600_000)?.drafts).toEqual({ a: draft })
    expect(readSession(stored, 13 * 3600_000)?.drafts).toEqual({})
    // Also when the app was only asleep, not reloaded.
    const awake = readSession(stored, 3600_000)!
    expect(draftOf(awake, 'a', 3600_000)).toEqual(draft)
    expect(draftOf(awake, 'a', 13 * 3600_000)).toBeUndefined()
    expect(readSession({ ...stored, split: 'Arms' }, 0)).toBeNull()
  })
  test('progress starts with the last trained exercise that has two logs', () => {
    const logs = [log(1, 'Row', '2026-12-10'), log(2, 'Row', '2026-12-12'), log(3, 'Curl', '2026-12-14')]
    expect(progressOf(logs)).toEqual({ exercises: ['Curl', 'Row'], start: 'Row' })
    expect(progressOf([logs[2]!]).start).toBe('Curl')
    expect(volume(logs[0]!)).toBe(1320)
  })
})

test('every exercise has its own Vietnamese name', () => {
  const data = JSON.parse(readFileSync(new URL('../../assets/data/recommendations.json', import.meta.url), 'utf8')) as { exercises: { name: string }[] }
  const names = data.exercises.map(({ name }) => exerciseName(name, 'vi'))
  expect(names.filter((name, i) => name === data.exercises[i]!.name)).toEqual([])
  expect(new Set(names).size).toBe(names.length)
  expect(exerciseName('Pushups', 'en')).toBe('Pushups')
})
