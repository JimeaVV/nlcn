import { readFileSync } from 'node:fs'
import { beforeAll, expect, test, vi } from 'vitest'

// preferences.ts reads the system setting as soon as it is loaded.
vi.hoisted(() => {
  globalThis.matchMedia = (() => ({ matches: false, addEventListener() {} })) as unknown as typeof matchMedia
})

import { Database, MemoryStorage } from '../src/data/database'
import { addFoods, deleteFoods, foodsOn, replaceFoods, saveMealPlan, scaleFood, undeleteFoods } from '../src/data/diary'
import { groupFoods } from '../src/data/meals'
import { dayKey } from '../src/engine/days'
import { calculateNutritionTargets } from '../src/engine/nutritionTargets'
import type { UserProfile } from '../src/engine/profile'
import { parseVnFoodData, type VnFoodData } from '../src/engine/vnFood'
import { generateVnMealPlan, parseMealPlanTags } from '../src/engine/vnMealPlanner'
import { FoodIndex } from '../src/food/foodIndex'
import { parseFoods } from '../src/food/foods'
import { readTyped } from '../src/screens/food/Manual'
import { meetsTargets, planRows, readPlan, readSavedPlan } from '../src/screens/food/plan'
import { dishParts, dishRows, foodRow, logName, recentDishes, resized } from '../src/screens/food/portions'
import { FoodSearch } from '../src/screens/food/search'
import { settle } from '../src/screens/food/VariantPicker'
import { weekOf } from '../src/screens/food/Week'

const read = (path: string) => readFileSync(new URL(`../../assets/data/${path}`, import.meta.url), 'utf8')
const today = dayKey(new Date())
let vn: VnFoodData
let foods: FoodSearch
let index: FoodIndex

beforeAll(() => {
  vn = parseVnFoodData({
    components: read('vn_food/components.csv'),
    dishes: read('vn_food/dishes.csv'),
    dishNames: read('vn_food/dish_names.csv'),
    variants: read('vn_food/food_variants.csv'),
  })
  index = new FoodIndex(parseFoods({ foods: read('foods/foods.csv'), dishes: read('foods/dishes.csv') }, vn))
  foods = new FoodSearch(index, vn)
})

const first = (text: string) => foods.search(text).exact[0]?.entry.nameVi

test('search finds dishes with and without accents, in both languages', () => {
  expect(first('pho bo')).toBe('Phở bò')
  expect(first('phở bò')).toBe('Phở bò')
  expect(first('PHO')).toBe('Phở bò')
  expect(first('tô phở bò')).toBe('Phở bò')
  expect(first('ca cao sua da')).toBe('Cacao sữa đá')
  expect(first('com tam suon')).toMatch(/^Cơm tấm sườn/)
  expect(first('broken rice')).toMatch(/^Cơm tấm/)
})

test('an accent still being typed does not empty the list', () => {
  for (const text of ['phơ', 'phở b', 'bún bo', 'trưn']) expect(foods.search(text).exact.length, text).toBeGreaterThan(0)
  // "bơ" is butter or avocado, never beef.
  expect(foods.search('bơ').exact.every(({ entry }) => !/^Bò/.test(entry.nameVi))).toBe(true)
})

test('a food that is not in the list is not answered with another one', () => {
  expect(foods.search('phở cá sấu').exact).toEqual([])
  expect(foods.search('phở cá sấu').shorter).toContain('phở')
  const nothing = { exact: [], close: [], shorter: [] }
  expect(foods.search('xyzzy')).toEqual(nothing)
  expect(foods.search('   ')).toEqual(nothing)
  // A similar product is only ever "similar".
  const milo = foods.search('milo')
  expect(milo.exact).toEqual([])
  expect(milo.close[0]!.entry.nameVi).toMatch(/sô-cô-la/)
  expect(milo.close.length).toBeGreaterThan(0)
})

test('cuts and ways of cooking are found too', () => {
  const found = foods.search('ức gà luộc').exact.map(({ entry }) => entry)
  expect(found.some((entry) => entry.id.startsWith('x:ga|uc'))).toBe(true)
  const starch = vn.variants.ga
  const boiled = starch.find((variant) => variant.key === 'uc|bo_da|luoc')!
  expect(settle(starch, { ...boiled, part: 'ma_dui' }).style).toBe('luoc')
  expect(settle(starch, { ...boiled, style: 'none' }).part).toBe('uc')
})

test('every shelf together is the whole list', () => {
  const counts = foods.counts()
  expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(index.entries.length)
  expect(foods.browse('drink')).toHaveLength(counts['drink']!)
})

test('a dish is logged as components that read back as one dish', async () => {
  const database = await Database.open(new MemoryStorage())
  const pho = index.byId.get('d:pho_bo')!
  const parts = dishParts(pho, vn)!
  const rows = dishRows(pho, parts, 'vi')
  expect(rows.length).toBeGreaterThan(1)
  const total = rows.reduce((sum, row) => sum + row.calories, 0)
  expect(total).toBeCloseTo((pho.kcal * pho.servings[0]!.grams) / 100, 6)
  // Without its broth it is still one dish.
  expect(dishRows(pho, parts.map((part, i) => (i === 0 ? { ...part, grams: 0 } : part)), 'vi')).toHaveLength(rows.length - 1)
  const more = { logged_date: today, meal: 'lunch', source: 'manual', confidence: null } as const
  await addFoods(database, rows.map((row) => ({ ...row, ...more })))
  expect(groupFoods(foodsOn(database.rows, today)).map((group) => group.name)).toEqual(['Phở bò'])
  const [recent] = recentDishes(database.rows, new Set())
  expect(recent).toMatchObject({ name: 'Phở bò' })
  expect(recent!.foods).toHaveLength(rows.length)
})

test('foods with brackets in their names are not taken for one dish', async () => {
  const database = await Database.open(new MemoryStorage())
  const bracketed = index.entries.filter((entry) => entry.dish === null && / \(bỏ da\)$/.test(entry.nameVi)).slice(0, 2)
  expect(bracketed).toHaveLength(2)
  const more = { logged_date: today, meal: 'lunch', source: 'manual', confidence: null } as const
  await addFoods(database, bracketed.map((entry) => ({ ...foodRow(entry, 100, 'vi'), ...more })))
  expect(groupFoods(foodsOn(database.rows, today))).toHaveLength(2)
  expect(logName('Ức gà hầm (bỏ da)')).toBe('Ức gà hầm, bỏ da')
  expect(logName('Phở bò')).toBe('Phở bò')
})

test('every single-component dish keeps its own name', () => {
  for (const entry of index.entries) {
    const parts = dishParts(entry, vn)
    if (parts?.length === 1) expect(dishRows(entry, parts, 'vi')[0]!.food_name).toBe(logName(entry.nameVi))
  }
})

test('undo puts a deleted food back in its place', async () => {
  const database = await Database.open(new MemoryStorage())
  const more = { logged_date: today, meal: 'lunch', source: 'manual', confidence: null } as const
  const rows = dishRows(index.byId.get('d:com_tam')!, dishParts(index.byId.get('d:com_tam')!, vn)!, 'vi')
  const ids = await addFoods(database, rows.map((row) => ({ ...row, ...more })))
  const before = foodsOn(database.rows, today)
  const deleted = await deleteFoods(database, [ids[1]!])
  await undeleteFoods(database, deleted)
  expect(foodsOn(database.rows, today)).toEqual(before)
  expect(groupFoods(before)).toHaveLength(1)
})

test('recent foods skip favourites and repeats', async () => {
  const database = await Database.open(new MemoryStorage())
  const apple = index.entries.find((entry) => entry.nameVi === 'Chuối')!
  const more = { logged_date: today, meal: 'snack', source: 'manual', confidence: null } as const
  const row = { ...scaleFood({ ...apple, name: 'Chuối', search: '', unitGrams: null, unitNameVi: null }, 118), ...more }
  await addFoods(database, [row, { ...row, food_name: 'Táo' }, row])
  expect(recentDishes(database.rows, new Set()).map((food) => food.name)).toEqual(['Chuối', 'Táo'])
  expect(recentDishes(database.rows, new Set(['Chuối'])).map((food) => food.name)).toEqual(['Táo'])
})

test('typed foods are checked before saving', () => {
  const typed = { name: ' Bánh ', calories: '250,5', grams: '', carbs: '', protein: '8', fat: '' }
  expect(readTyped(typed).food).toEqual({ food_name: 'Bánh', grams: null, calories: 250.5, carbs: 0, protein: 8, fat: 0 })
  expect(readTyped({ ...typed, name: ' ' }).wrong.name).toBe(true)
  expect(readTyped({ ...typed, name: 'a'.repeat(201) }).food).toBeNull()
  expect(readTyped({ ...typed, calories: '' }).wrong.calories).toBe(true)
  expect(readTyped({ ...typed, calories: '10001' }).food).toBeNull()
  expect(readTyped({ ...typed, grams: '0' }).wrong.grams).toBe(true)
  expect(readTyped({ ...typed, fat: 'x' }).wrong.fat).toBe(true)
})

test('the week always ends on today, or whole weeks before', () => {
  expect(weekOf('2026-12-22', '2026-12-22')).toEqual(
    ['16', '17', '18', '19', '20', '21', '22'].map((day) => `2026-12-${day}`),
  )
  expect(weekOf('2026-12-16', '2026-12-22')[6]).toBe('2026-12-22')
  expect(weekOf('2026-12-15', '2026-12-22')).toContain('2026-12-15')
  expect(weekOf('2026-12-15', '2026-12-22')[6]).toBe('2026-12-15')
})

test('a saved plan opens again and goes into the diary; a damaged one does not', async () => {
  const profile: UserProfile = {
    age: 21, gender: 'male', height: 175, weight: 70, activityLevel: 1.55, goal: 'gain', calorieOverride: null, proteinOverride: null,
  } // prettier-ignore
  const targets = calculateNutritionTargets(profile)
  const plan = generateVnMealPlan(vn, parseMealPlanTags(read('vn_food/meal_plan.csv')), {
    dailyCalories: targets.target_calories,
    proteinTarget: targets.protein_target,
    bodyWeightKg: 70,
    goal: 'gain',
    seed: 7,
  })
  const database = await Database.open(new MemoryStorage())
  await saveMealPlan(database, targets, plan)
  const json = database.rows.meal_plan_history[0]!.plan_json
  const view = readSavedPlan(json)!
  expect(view).toEqual(readPlan({ ...targets, data: plan }))
  expect(view.meals.map((meal) => meal.name)).toEqual(['Breakfast', 'Lunch', 'Snack', 'Dinner'])
  expect(meetsTargets(view)).toBe(true)

  const rows = planRows(view)!
  await addFoods(database, rows.map(({ meal, food }) => ({ ...food, logged_date: today, meal, source: 'mealPlan', confidence: null })))
  const logged = foodsOn(database.rows, today).reduce((sum, row) => sum + row.calories, 0)
  expect(logged).toBeCloseTo(plan.total_calo, 0)

  // Plans from before the diary had no numbers per food.
  const old = JSON.parse(json) as { data: { meals: Record<string, { items: Record<string, unknown>[] }> } }
  delete old.data.meals['Lunch']!.items[0]!['serving_calo']
  expect(planRows(readSavedPlan(JSON.stringify(old))!)).toBeNull()
  for (const broken of ['', '{', '{}', 'null', '[]', json.replace('"total_calo"', '"x"')]) expect(readSavedPlan(broken)).toBeNull()
})

test('the target range includes its ends', () => {
  const plan = (calories: number, protein: number) =>
    meetsTargets({ bmr: 0, tdee: 0, meals: [], target: { calories: 2000, protein: 100 }, total: { calories, protein, carbs: 0, fat: 0 } })
  expect([plan(2100, 120), plan(1900, 90), plan(2101, 100), plan(2000, 121), plan(2000, 89)]).toEqual([true, true, false, false, false])
})

test('a logged dish can be changed and put back', async () => {
  const database = await Database.open(new MemoryStorage())
  const log = { logged_date: today, meal: 'lunch', source: 'manual', confidence: null } as const
  const ids = await addFoods(database, [
    { ...log, food_name: 'Cơm trắng (Cơm tấm)', grams: 200, calories: 260, protein: 5, carbs: 56, fat: 1 },
    { ...log, food_name: 'Sườn (Cơm tấm)', grams: 100, calories: 240, protein: 24, carbs: 2, fat: 15 },
    { ...log, food_name: 'Trà đá', grams: null, calories: 2, protein: 0, carbs: 0, fat: 0 },
  ])
  const before = foodsOn(database.rows, today)
  const [rice, , tea] = before

  // Half the rice, no rib, moved to dinner; the tea is not touched.
  const old = await replaceFoods(database, ids.slice(0, 2), [{ ...resized(rice!, 100), meal: 'dinner' }])
  expect(foodsOn(database.rows, today)).toEqual([
    { ...rice, grams: 100, calories: 130, protein: 2.5, carbs: 28, fat: 0.5, meal: 'dinner' },
    tea,
  ])
  await replaceFoods(database, ids.slice(0, 2), old)
  expect(foodsOn(database.rows, today)).toEqual(before)

  expect(resized(tea!, 2)).toMatchObject({ grams: null, calories: 4 })
  await expect(replaceFoods(database, [ids[0]!], [resized(rice!, 6000)])).rejects.toThrow('5000')
  expect(foodsOn(database.rows, today)).toEqual(before)
})
