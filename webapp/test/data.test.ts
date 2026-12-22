import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import initSqlJs from 'sql.js'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { BackupError, backupText, createBackup, readBackup, restoreRows } from '../src/data/backup'
import { BrowserStorage, Database, MemoryStorage } from '../src/data/database'
import {
  addFavorite,
  addFoods,
  addWater,
  clearHistory,
  dailyTotals,
  deleteFoods,
  deleteWeight,
  foodsOn,
  getProfile,
  InvalidEntryError,
  type NewFood,
  recentFoods,
  saveProfile,
  saveWeight,
  saveWorkoutLog,
  setWater,
  undeleteFoods,
  waterOn,
  weighIns,
} from '../src/data/diary'
import { importFlutterData } from '../src/data/flutterImport'
import { readPreference, writePreference } from '../src/data/preferences'
import { tableNames, timestamp } from '../src/data/schema'
import { dayKey } from '../src/engine/days'
import { suggestProgressiveOverload } from '../src/engine/fitness'
import type { UserProfile } from '../src/engine/profile'

const today = dayKey(new Date())
const profile: UserProfile = {
  age: 21,
  gender: 'male',
  height: 170,
  weight: 68.4,
  activityLevel: 1.55,
  goal: 'maintain',
  calorieOverride: null,
  proteinOverride: null,
}
const food = (food_name: string, changes: Partial<NewFood> = {}): NewFood => ({
  logged_date: today,
  meal: 'lunch',
  food_name,
  grams: 150,
  calories: 200,
  protein: 10,
  carbs: 20,
  fat: 5,
  source: 'manual',
  confidence: null,
  ...changes,
})

let count = 0
const storages = {
  memory: () => new MemoryStorage(),
  IndexedDB: () => new BrowserStorage(`test-${count++}`),
}

beforeEach(() => {
  const items = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  })
})

test('a lost connection is opened again', async () => {
  const open = vi.spyOn(indexedDB, 'open')
  const db = await Database.open(storages.IndexedDB())
  const connection = open.mock.results.at(-1)!.value.result as IDBDatabase
  connection.close()
  await addWater(db, today, 250)
  expect(waterOn(db.rows, today)).toBe(250)
  open.mockRestore()
})

test('timestamps are local, without a zone', () => {
  expect(timestamp(new Date(2026, 11, 22, 1, 2, 3, 45))).toBe('2026-12-22T01:02:03.045')
})

describe.each(Object.entries(storages))('data in %s', (_, storage) => {
  test('the profile weight follows the newest weigh-in', async () => {
    const db = await Database.open(storage())
    await saveWeight(db, 70, '2026-01-05')
    await saveProfile(db, profile, '2026-01-10')
    await saveWeight(db, 72, '2026-01-01')
    expect(getProfile(db.rows)?.weight).toBe(68.4)
    expect(weighIns(db.rows).map((entry) => entry.day)).toEqual(['2026-01-10', '2026-01-05', '2026-01-01'])
    // A new goal is not a weigh-in.
    await saveProfile(db, { ...profile, goal: 'gain' }, '2026-01-12')
    expect(db.rows.weight_history).toHaveLength(3)
    await deleteWeight(db, weighIns(db.rows)[0]!.id)
    expect(getProfile(db.rows)).toMatchObject({ weight: 70, goal: 'gain' })
  })

  test('foods are logged all or none, deleted, and put back in place', async () => {
    const db = await Database.open(storage())
    await addFoods(db, [food('Phở bò'), food('  Cơm tấm '), food('Táo', { meal: 'snack' })])
    await expect(addFoods(db, [food('Bún'), food('', {})])).rejects.toThrow(InvalidEntryError)
    await expect(addFoods(db, [food('Bún', { logged_date: '2999-01-01' })])).rejects.toThrow(InvalidEntryError)
    expect(foodsOn(db.rows, today).map((row) => row.food_name)).toEqual(['Phở bò', 'Cơm tấm', 'Táo'])
    const deleted = await deleteFoods(db, [foodsOn(db.rows, today)[1]!.id])
    expect(dailyTotals(db.rows, today, today).get(today)?.calories).toBe(400)
    await undeleteFoods(db, deleted)
    expect(foodsOn(db.rows, today).map((row) => row.food_name)).toEqual(['Phở bò', 'Cơm tấm', 'Táo'])
    await addFoods(db, [food('Phở bò', { grams: 300 })])
    expect(recentFoods(db.rows).map((row) => [row.food_name, row.grams])).toEqual([
      ['Phở bò', 300],
      ['Táo', 150],
      ['Cơm tấm', 150],
    ])
  })

  test('two quick taps on the water button count twice', async () => {
    const db = await Database.open(storage())
    await Promise.all([addWater(db, today, 250), addWater(db, today, 250)])
    expect(waterOn(db.rows, today)).toBe(500)
    expect(await addWater(db, today, -900)).toBe(0)
    await Promise.all([setWater(db, today, 1000), setWater(db, today, 1000)])
    expect(waterOn(db.rows, today)).toBe(1000)
  })

  test('a starred food keeps its newest portion', async () => {
    const db = await Database.open(storage())
    await addFavorite(db, food('Phở bò'))
    await addFavorite(db, food('Phở bò ', { grams: 400 }))
    expect(db.rows.favorite_food).toMatchObject([{ food_name: 'Phở bò', grams: 400 }])
  })

  test('a failed change saves nothing', async () => {
    const source = storage()
    const db = await Database.open(source)
    await addWater(db, today, 250)
    await expect(
      db.change(['water_log'], (draft) => {
        draft.water_log = []
        throw new Error('stop')
      }),
    ).rejects.toThrow('stop')
    expect(waterOn((await Database.open(source)).rows, today)).toBe(250)
    expect(await addWater(db, today, 250)).toBe(500)
  })

  test('a backup restores to the same data, replacing what was there', async () => {
    const db = await Database.open(storage())
    await saveProfile(db, profile)
    await addFoods(db, [food('Phở bò'), food('Tự nấu', { grams: null })])
    await addFavorite(db, food('Phở bò'))
    await addWater(db, today, 750)
    const suggestion = suggestProgressiveOverload({
      exerciseName: 'Barbell Bench Press',
      currentWeight: 40,
      reps: [10, 10, 9],
      difficulty: 'Moderate',
    })
    await saveWorkoutLog(db, 'Barbell Bench Press', suggestion)
    const text = backupText(createBackup(db))

    const source = storage()
    const other = await Database.open(source)
    await addFoods(other, [food('Sẽ bị thay')])
    await restoreRows(other, readBackup(text))
    expect(other.rows).toEqual(db.rows)
    expect((await Database.open(source)).rows).toEqual(db.rows)
    await clearHistory(other)
    expect(other.rows.workout_logs).toEqual([])
    expect(other.rows.food_log).toHaveLength(2)
  })
})

describe('reading a backup', () => {
  const file = (tables: object, changes: object = {}) =>
    JSON.stringify({ app: 'optifit', schema: 6, tables, ...changes })
  const water = { logged_date: '2026-12-22', ml: 250, updated_at: '2026-12-22T10:00:00.000' }

  test('tables an older file lacks are empty, and columns take their default', () => {
    const { goal: _, ...old } = {
      id: 1, age: 21, gender: 'male', height: 170, weight: 68, activity_level: 1.2, goal: 'x', updated_at: '2026-01-01',
    } // prettier-ignore
    const rows = readBackup(file({ user_profile: [old], food_log: null }, { schema: 2 }))
    expect(rows.user_profile[0]).toMatchObject({ goal: 'maintain', calorie_override: null })
    expect(rows.food_log).toEqual([])
  })

  test.each([
    ['not JSON', '{'],
    ['another app', file({}, { app: 'other' })],
    ['a newer version', file({}, { schema: 7 })],
    ['an unknown table', file({ secrets: [] })],
    ['an unknown column', file({ water_log: [{ ...water, extra: 1 }] })],
    ['a missing value', file({ water_log: [{ ...water, ml: null }] })],
    ['a wrong type', file({ water_log: [{ ...water, ml: 'a lot' }] })],
    ['a repeated day', file({ water_log: [water, water] })],
  ])('refuses %s', (_, text) => {
    expect(() => readBackup(text)).toThrow(BackupError)
  })
})

describe('data of the Flutter web build', async () => {
  const SQL = await initSqlJs()
  const load = async () => SQL

  /** The file as the Android and web apps create it, from the Dart source. */
  function oldFile(): Uint8Array {
    const source = readFileSync(new URL('../../lib/services/database_service.dart', import.meta.url), 'utf8')
    const statements = [...source.matchAll(/'''\s*(create table[\s\S]*?)'''/g)].map((match) => match[1]!)
    expect(statements).toHaveLength(tableNames.length)
    const old = new SQL.Database()
    for (const statement of statements) old.run(statement)
    old.run('pragma user_version = 6')
    old.run("insert into water_log values ('2026-12-20', 1500, '2026-12-20T10:00:00.000')")
    old.run(
      "insert into user_profile values (1, 21, 'male', 170, 68.4, 1.55, 'gain', null, null, '2026-12-20T10:00:00.000')",
    )
    for (let i = 0; i < 200; i++) {
      old.run(
        "insert into food_log(logged_date, meal, food_name, grams, calories, protein, carbs, fat, source, confidence, created_at) values ('2026-12-20', 'lunch', ?, 150.5, 200, 10, 20, 5, 'camera', 0.9, '2026-12-20T10:00:00.000')",
        [`Bún riêu số ${i}`],
      )
    }
    return old.export()
  }

  async function storeOld(file: Uint8Array, journalLength = 0) {
    await new Promise((resolve) => (indexedDB.deleteDatabase('sqflite_databases').onsuccess = resolve))
    const open = indexedDB.open('sqflite_databases', 1)
    open.onupgradeneeded = () => {
      open.result.createObjectStore('files', { autoIncrement: true }).createIndex('fileName', 'name', { unique: true })
      open.result.createObjectStore('blocks')
    }
    await new Promise((resolve) => (open.onsuccess = resolve))
    const transaction = open.result.transaction(['files', 'blocks'], 'readwrite')
    transaction.objectStore('files').add({ name: '/optifit.db', length: file.length })
    transaction.objectStore('files').add({ name: '/optifit.db-journal', length: journalLength })
    for (let offset = 0; offset < file.length; offset += 4096) {
      const block = new Uint8Array(4096)
      block.set(file.subarray(offset, offset + 4096))
      transaction.objectStore('blocks').put(block.buffer, [1, offset])
    }
    await new Promise((resolve) => (transaction.oncomplete = resolve))
    open.result.close()
  }

  test('is brought over once', async () => {
    await storeOld(oldFile())
    const db = await Database.open(storages.IndexedDB())
    expect(await importFlutterData(db, load)).toBe('imported')
    expect(getProfile(db.rows)).toMatchObject({ weight: 68.4, goal: 'gain' })
    expect(waterOn(db.rows, '2026-12-20')).toBe(1500)
    expect(db.rows.food_log).toHaveLength(200)
    expect(db.rows.food_log[199]).toMatchObject({ id: 200, food_name: 'Bún riêu số 199', grams: 150.5 })
    expect(await importFlutterData(db, load)).toBe('nothing')
  })

  test('joins what was written after a failed try, which wins', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await storeOld(oldFile())
    const db = await Database.open(storages.IndexedDB())
    expect(await importFlutterData(db, () => Promise.reject(new Error('offline')))).toBe('failed')
    await addWater(db, today, 250)
    await addWater(db, '2026-12-20', 500)
    const [id] = await addFoods(db, [food('Táo')])
    expect(await importFlutterData(db, load)).toBe('imported')
    expect(waterOn(db.rows, today)).toBe(250)
    expect(waterOn(db.rows, '2026-12-20')).toBe(500)
    expect(getProfile(db.rows)).toMatchObject({ weight: 68.4 })
    expect(db.rows.food_log).toHaveLength(201)
    expect(new Set(db.rows.food_log.map((row) => row.id)).size).toBe(201)
    expect(db.rows.food_log.find((row) => row.id === id)).toMatchObject({ food_name: 'Táo' })
    expect(await importFlutterData(db, load)).toBe('nothing')
    expect(db.rows.food_log).toHaveLength(201)
  })

  test('is read after a cut-off write if the file is sound, not when it is damaged', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await storeOld(oldFile(), 512)
    const db = await Database.open(storages.IndexedDB())
    expect(await importFlutterData(db, load)).toBe('imported')
    localStorage.setItem('macrorunner.flutter_import', '')
    await storeOld(oldFile().fill(7, 8192, 12288), 512)
    const other = await Database.open(storages.IndexedDB())
    expect(await importFlutterData(other, load)).toBe('failed')
    expect(other.rows.food_log).toEqual([])
  })

  test('is not created where there was none', async () => {
    await new Promise((resolve) => (indexedDB.deleteDatabase('sqflite_databases').onsuccess = resolve))
    const db = await Database.open(storages.IndexedDB())
    expect(await importFlutterData(db, load)).toBe('nothing')
    expect((await indexedDB.databases()).map((info) => info.name)).not.toContain('sqflite_databases')
  })
})

test('preferences are the ones the Flutter web build stored', () => {
  localStorage.setItem('flutter.selected_app_language', '"en"')
  localStorage.setItem('flutter.online_consent', '2')
  localStorage.setItem('flutter.online_recognition', 'oops')
  expect(readPreference('selected_app_language')).toBe('en')
  expect(readPreference('online_consent')).toBe(2)
  expect(readPreference('online_recognition')).toBe(false)
  writePreference('online_recognition', true)
  expect(localStorage.getItem('flutter.online_recognition')).toBe('true')
})
