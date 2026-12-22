import { readFileSync } from 'node:fs'
import { beforeAll, expect, test, vi } from 'vitest'

vi.hoisted(() => {
  globalThis.matchMedia = (() => ({ matches: false, addEventListener() {} })) as unknown as typeof matchMedia
})

import { Database, MemoryStorage } from '../src/data/database'
import { addFoods, deleteFoods, foodsOn } from '../src/data/diary'
import { groupFoods } from '../src/data/meals'
import { dayKey } from '../src/engine/days'
import { sumTotals } from '../src/engine/macroSplit'
import { parseVnFoodData, type VnFoodData } from '../src/engine/vnFood'
import { parseScan, resolveScan } from '../src/food'
import { FoodIndex } from '../src/food/foodIndex'
import { parseFoods } from '../src/food/foods'
import {
  addPart, changePart, itemGrams, itemOfEntry, itemOfTyped, itemRows, plateOf, plateRows, plateTotals, refine, reopen, resize, resizeTo,
  settle, stepFor, stepped, thickness, variantsFor,
} from '../src/screens/scan/plateItems' // prettier-ignore

const read = (path: string) => readFileSync(new URL(`../../assets/data/${path}`, import.meta.url), 'utf8')
let vn: VnFoodData
let index: FoodIndex
beforeAll(() => {
  vn = parseVnFoodData({
    components: read('vn_food/components.csv'),
    dishes: read('vn_food/dishes.csv'),
    dishNames: read('vn_food/dish_names.csv'),
    variants: read('vn_food/food_variants.csv'),
  })
  index = new FoodIndex(parseFoods({ foods: read('foods/foods.csv'), dishes: read('foods/dishes.csv') }, vn))
})

const food = (name_vi: string, name_en: string, more: object = {}) => ({
  name_vi, name_en, terms: [], kind: 'food', prep: '', parts: [], amount: 300, unit: 'g', iced: false, cue: '', confidence: 'high', choice: null, ...more,
}) // prettier-ignore
const plate = (...items: object[]) => plateOf(resolveScan(index, vn, parseScan({ v: 2, model: 'haiku', items })), vn)
const comTam = () =>
  food('Cơm tấm', 'Broken rice with grilled pork', {
    amount: 500,
    parts: [
      { name_vi: 'Cơm', name_en: 'Rice', grams: 200 },
      { name_vi: 'Sườn nướng', name_en: 'Grilled pork rib', grams: 120 },
    ],
  })

test('a cup of cocoa is cocoa, with the numbers of the list', () => {
  const [item] = plate(food('Cacao sữa', 'Hot cocoa with milk', { kind: 'drink', amount: 250, unit: 'ml' }))
  expect(item!.doubt).toBeNull()
  expect(item!.entry!.nameVi).toMatch(/cacao/i)
  const [row] = itemRows(item!, 'vi')
  expect(row!.food_name).toMatch(/cacao/i)
  expect(row!.calories).toBeCloseTo((item!.entry!.kcal * row!.grams!) / 100)
  expect(row!.grams).toBeGreaterThan(240)
})

test('an unsure food has no numbers until the person chooses', () => {
  const [item] = plate(food('Canh rau', 'Vegetable soup', { confidence: 'low', unit: 'ml' }))
  expect(item!.doubt).toBe('check')
  expect(item!.entry).toBeNull()
  expect(itemRows(item!, 'vi')).toEqual([])
  expect(item!.choices.length).toBeGreaterThan(1)
  const chosen = settle(item!, item!.choices[1]!, vn)
  expect(itemGrams(chosen)).toBe(300)
  expect(plateTotals([chosen]).calories).toBeCloseTo(item!.choices[1]!.kcal * 3)
  // Changing the mind: unsure again, the present food first, still no numbers.
  const again = reopen(chosen)
  expect(again.choices[0]!.id).toBe(chosen.entry!.id)
  expect(itemRows(again, 'vi')).toEqual([])
})

test('an unknown food never gets numbers by itself', () => {
  const [item] = plate(food('Zzyzx quux', 'Zzyzx quux', { choice: 'none' }))
  expect(item!.doubt).toBe('none')
  expect(itemRows(item!, 'vi')).toEqual([])
  const typed = itemOfTyped({ food_name: 'Bánh lạ (nhà làm)', grams: null, calories: 200, protein: 1, carbs: 2, fat: 3 }, item)
  expect(itemRows(typed, 'vi')).toEqual([{ food_name: 'Bánh lạ, nhà làm', grams: null, calories: 200, protein: 1, carbs: 2, fat: 3 }])
  expect(itemRows(resize(typed, 0.5), 'vi')[0]).toMatchObject({ grams: null, calories: 100, protein: 0.5 })
})

test('a dish comes in parts and is logged as one dish', async () => {
  const [item] = plate(comTam())
  expect(item!.doubt).toBeNull()
  expect(item!.entry!.id).toBe('d:com_tam')
  expect(itemGrams(item!)).toBeGreaterThan(495)
  expect(itemGrams(item!)).toBeLessThan(505)
  const rows = plateRows([item!], 'vi')
  expect(rows.length).toBeGreaterThan(3)
  expect(rows.every((row) => row.food_name.endsWith(' (Cơm tấm)'))).toBe(true)

  const database = await Database.open(new MemoryStorage())
  const day = dayKey(new Date())
  const ids = await addFoods(database, rows.map((row) => ({ ...row, logged_date: day, meal: 'lunch' as const, source: 'camera' as const, confidence: null })))
  const groups = groupFoods(foodsOn(database.rows, day))
  expect(groups).toHaveLength(1)
  expect(groups[0]!.name).toBe('Cơm tấm')
  expect(groups[0]!.calories).toBeCloseTo(sumTotals(rows).calories)
  await deleteFoods(database, ids)
  expect(foodsOn(database.rows, day)).toEqual([])
})

test('amounts: the whole dish, one part, a part not eaten', () => {
  const item = plate(comTam())[0]!
  const full = plateTotals([item]).calories
  expect(plateTotals([resize(item, 0.5)]).calories / full).toBeCloseTo(0.5, 1)
  expect(itemGrams(resizeTo(item, 300))).toBeCloseTo(300, 0)
  expect(itemGrams(resizeTo(item, 99_999))).toBeLessThanOrEqual(5001)
  const rice = item.parts.find((part) => part.component.code === 'com')!
  const less = changePart(item, rice.key, { off: true })
  expect(itemRows(less, 'vi').some((row) => row.food_name.startsWith('Cơm ('))).toBe(false)
  expect(itemGrams(changePart(less, rice.key, { off: false }))).toBe(itemGrams(item))
  // Only the rice was eaten: that is rice of the dish, not the dish.
  const only = { ...item, parts: item.parts.map((part) => ({ ...part, off: part !== rice })) }
  expect(itemRows(only, 'vi').map((row) => row.food_name)).toEqual(['Cơm (Cơm tấm)'])
})

test('a cut of meat and an added part', () => {
  const item = plate(comTam())[0]!
  const rib = item.parts.find((part) => part.component.code === 'suon_nuong')!
  const variants = vn.variants.heo
  expect(variantsFor(rib)?.[0]).toBe('heo')
  const refined = refine(item, rib.key, variants[0]!)
  const row = refined.parts.find((part) => part.key === rib.key)!
  expect([row.grams, row.component.kcal, row.component.code]).toEqual([rib.grams, variants[0]!.kcal, 'suon_nuong'])
  const egg = [...index.byId.values()].find((entry) => entry.id.startsWith('c:') || entry.nameVi === 'Trứng gà luộc')!
  const more = itemRows(addPart(item, egg), 'vi')
  expect(more).toHaveLength(itemRows(item, 'vi').length + 1)
  expect(more.at(-1)!.food_name).toBe(`${egg.nameVi} (Cơm tấm)`)
})

test('an amount the photo did not tell is one usual serving, and says so', () => {
  const [item] = plate({ ...comTam(), amount: null, parts: [] })
  expect(item!.amountKnown).toBe(false)
  expect(itemGrams(item!)).toBeCloseTo(item!.entry!.servings[0]!.grams)
  expect(itemOfEntry(item!.entry!, vn).amountKnown).toBe(true)
})

test('steps and heights', () => {
  expect([50, 150, 250, 534, 2].map(stepFor)).toEqual([10, 25, 50, 100, 5])
  expect([stepped(534, 100, -1), stepped(534, 100, 1), stepped(300, 50, 1), stepped(5, 5, -1), stepped(3, 5, -1)]).toEqual([500, 600, 350, 5, 3])
  expect([thickness(100, 100), thickness(50, 100), thickness(0, 100), thickness(1, 500)]).toEqual([54, 27, 2, 2])
})
