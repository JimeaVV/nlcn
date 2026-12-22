import { describe, expect, test } from 'vitest'
import { backupText, createBackup, readBackup, restoreRows } from '../src/data/backup'
import { Database, MemoryStorage } from '../src/data/database'
import { addFoods, saveProfile, saveWeight } from '../src/data/diary'
import { emptyRows, tableNames, timestamp } from '../src/data/schema'
import { addDays, dayKey } from '../src/engine/days'
import { daysCovered, FileError, isEmpty, previewBackup } from '../src/screens/settings/backupFile'
import { checkInviteCode, codeEnding } from '../src/screens/settings/inviteCode'

const today = '2026-12-22'
const file = (tables: object, rest: object = {}) =>
  JSON.stringify({ app: 'optifit', schema: 6, exported_at: '2026-12-22T14:10:05.123', tables, ...rest })
const weight = (id: number, recorded_date: string, weight_kg: number) => ({ id, recorded_date, weight_kg, updated_at: '2026-12-22T07:00:00.000' })
const food = (id: number, change: object = {}) => ({
  id, logged_date: today, meal: 'lunch', food_name: 'Cơm', grams: 150, calories: 194, protein: 4, carbs: 42, fat: 0.4,
  source: 'manual', confidence: null, created_at: '2026-12-22T12:00:00.000', ...change,
}) // prettier-ignore
const problem = (text: string) => {
  try {
    previewBackup(text, today)
    return null
  } catch (error) {
    return error instanceof FileError ? error.problem : error
  }
}

describe('looking into a backup file', () => {
  test('a file of this app comes back whole', async () => {
    const db = await Database.open(new MemoryStorage())
    const now = dayKey(new Date())
    await saveProfile(db, { age: 22, gender: 'female', height: 160, weight: 52, activityLevel: 1.375, goal: 'lose', calorieOverride: null, proteinOverride: 90 })
    await saveWeight(db, 52.4, addDays(now, -3))
    await addFoods(db, [{ logged_date: now, meal: 'snack', food_name: 'Táo', grams: null, calories: 95, protein: 0.5, carbs: 25, fat: 0.3, source: 'manual', confidence: null }])
    const preview = previewBackup(backupText(createBackup(db)), now)
    expect(preview.rows).toEqual(db.rows)
    expect(preview.skipped).toEqual({})
    expect(preview.exportedAt?.slice(0, 10)).toBe(timestamp().slice(0, 10))
    const other = await Database.open(new MemoryStorage())
    await restoreRows(other, preview.rows)
    expect(other.rows).toEqual(db.rows)
  })

  test('an old Android file without later tables and columns still opens', () => {
    const profile = { id: 1, age: 21, gender: 'male', height: 175, weight: 70, activity_level: 1.55, updated_at: '2026-10-01T08:00:00.000' }
    const { rows, skipped } = previewBackup('\uFEFF' + file({ user_profile: [profile] }, { schema: 2, exported_at: undefined }), today)
    expect(rows.user_profile[0]).toMatchObject({ goal: 'maintain', calorie_override: null })
    expect(skipped).toEqual({})
  })

  test.each([
    ['hello', 'notBackup'], ['[1]', 'notBackup'], ['null', 'notBackup'], ['{"app":"other"}', 'notBackup'],
    [file({}, { schema: 7 }), 'newer'], [file({}, { schema: 0 }), 'damaged'], [file({ secrets: [] }), 'damaged'],
    [file({ weight_history: [{ id: 1 }] }), 'damaged'], [file({ weight_history: [weight(1, today, 60), weight(2, today, 61)] }), 'damaged'],
  ])('%s is refused', (text, reason) => expect(problem(text)).toBe(reason)) // prettier-ignore

  test('rows the forms would refuse are left out and counted; the rest is kept', () => {
    const { rows, skipped } = previewBackup(
      file({
        user_profile: [{ id: 1, age: 7, gender: 'male', height: 175, weight: 70, activity_level: 1.55, updated_at: today }],
        weight_history: [weight(1, today, 900), weight(2, '2026-12-21', 68.4), weight(3, '2026-02-30', 68), weight(4, '2027-05-01', 68), weight(5, '2026-12-23', 68)],
        food_log: [food(1), food(2, { calories: -5 }), food(3, { meal: 'brunch' }), food(4, { food_name: '  ' }), food(5, { confidence: 3 })],
        water_log: [{ logged_date: today, ml: 1250, updated_at: today }, { logged_date: '2026-12-20', ml: 99999, updated_at: today }],
        workout_plan_history: [{ id: 1, split: 'Push', level: 'Beginner', target_time: 60, estimated_time: 55, exercises_json: '{oops', created_at: '2026-12-22T12:00:00.000' }],
      }),
      today,
    )
    expect(rows.weight_history.map((row) => row.id)).toEqual([2, 5])
    expect(rows.food_log.map((row) => row.id)).toEqual([1])
    expect(rows.water_log).toHaveLength(1)
    expect(skipped).toEqual({ user_profile: 1, weight_history: 3, food_log: 4, water_log: 1, workout_plan_history: 1 })
  })

  test('says which days it covers', () => {
    const rows = readBackup(file({ weight_history: [weight(1, '2026-12-01', 70)], food_log: [food(1)] }))
    expect(daysCovered(rows)).toEqual({ from: '2026-12-01', to: today })
    expect(daysCovered(emptyRows())).toBeNull()
    expect(isEmpty(emptyRows())).toBe(true)
    expect(isEmpty(rows)).toBe(false)
    expect(tableNames).toHaveLength(8)
  })
})

describe('checking an invite code', () => {
  const answer = (status: number, body: unknown = { error: { code: status, message: '' } }) => {
    const calls: RequestInit[] = []
    const ask = (async (_: unknown, init: RequestInit) => {
      calls.push(init)
      return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })
    }) as typeof fetch
    return { ask, calls }
  }
  test.each([[401, 'refused'], [400, 'accepted'], [500, 'unknown'], [405, 'unknown']] as const)('HTTP %d means %s', async (status, result) => {
    expect(await checkInviteCode('ma-thu', answer(status).ask)).toBe(result)
  }) // prettier-ignore
  test('sends no photo, so that nothing is counted or asked', async () => {
    const { ask, calls } = answer(400)
    await checkInviteCode('ma-thu', ask)
    expect(calls).toHaveLength(1)
    expect(calls[0]!.body).toBe('{}')
  })
  test('an answer that is not from the relay decides nothing', async () => {
    expect(await checkInviteCode('ma-thu', answer(400, '<html>').ask)).toBe('unknown')
    expect(await checkInviteCode('ma-thu', (() => Promise.reject(new TypeError())) as typeof fetch)).toBe('unknown')
  })
  test('letters a header cannot carry are refused without asking', async () => {
    const { ask, calls } = answer(400)
    expect(await checkInviteCode('mã-thử', ask)).toBe('refused')
    expect(calls).toHaveLength(0)
  })
  test('shows the end of long codes only', () => {
    expect(codeEnding('ma-thu-nghiem')).toBe('em')
    expect(codeEnding('abcd')).toBe('')
  })
})
