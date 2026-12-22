import { readFileSync } from 'node:fs'
import { expect, test, vi } from 'vitest'

// preferences.ts reads the system setting as soon as it is loaded.
vi.hoisted(() => {
  globalThis.matchMedia = (() => ({ matches: false, addEventListener() {} })) as unknown as typeof matchMedia
})

import { formatMeasurement, formatNumber, formatSigned, inputNumber, kg, matchesSearch, parseDecimal } from '../src/app/format'
import { groupFoods, mealAt } from '../src/data/meals'
import type { FoodLogRow, MealSlot } from '../src/data/schema'
import type { Language } from '../src/engine/vnFood'

const parity = JSON.parse(readFileSync(new URL('fixtures/engine-parity.json', import.meta.url), 'utf8')) as {
  formats: [Language, number, number, string][]
}

test('numbers print as on Android', () => {
  expect(parity.formats.length).toBeGreaterThan(1000)
  const wrong = parity.formats.filter(([language, decimals, value, text]) => formatNumber(value, decimals, language) !== text)
  expect(wrong).toEqual([])
})

test('measurements, signs and typed numbers', () => {
  expect(formatMeasurement(60, 'vi')).toBe('60')
  expect(formatMeasurement(62.5, 'vi')).toBe('62,5')
  expect(formatSigned(0.6, 1, 'en')).toBe('+0.6')
  expect([' 1,5 ', '1.5', '.5', '1.800', '-2'].map(parseDecimal)).toEqual([1.5, 1.5, 0.5, 1800, -2])
  expect(['', '1,2,3', '12a', 'NaN', '1e3', ','].map(parseDecimal)).toEqual(Array(6).fill(null))
  // The Flutter build turned 61.25 into 61.3 and 1000 into 1 here (SPEC 8.3).
  for (const value of [61.25, 1000, 0.5]) expect(parseDecimal(inputNumber(value, 'vi'))).toBe(value)
})

test('search ignores accents and word order', () => {
  expect(matchesSearch('pho bo', 'Phở bò', 'Beef pho')).toBe(true)
  expect(matchesSearch('dau hu', 'Đậu hũ')).toBe(true)
  expect(matchesSearch('bo kho', 'Phở bò')).toBe(false)
  expect(matchesSearch('  ', 'Phở bò')).toBe(false)
})

let id = 0
const food = (meal: MealSlot, food_name: string, calories = 100): FoodLogRow => ({
  id: ++id,
  logged_date: '2026-12-22',
  meal,
  food_name,
  grams: 100,
  calories,
  protein: 0,
  carbs: 0,
  fat: 0,
  source: 'manual',
  confidence: null,
  created_at: '',
})

test('typed thousands read as they are printed', () => {
  expect(['1.200', '1,200', '10.000', '1.234.567'].map(parseDecimal)).toEqual([1200, 1200, 10000, 1234567])
  expect(['0.125', '1.25', '1.2000', '12,5', '1.2.3', '1,234.567'].map(parseDecimal)).toEqual([0.125, 1.25, 1.2, 12.5, null, null])
  expect([60, 62.5, 63.75].map((load) => kg(load).replace(/[^\d,]/g, ''))).toEqual(['60', '62,5', '63,75'])
})

test('components of one dish are one group', () => {
  const groups = groupFoods([
    food('dinner', 'Táo'),
    food('breakfast', 'Bánh phở (Phở bò)', 292),
    food('lunch', 'Cơm (Cơm tấm)'),
    food('breakfast', 'Bò (Phở bò)', 146),
    food('breakfast', 'Cà phê'),
    food('breakfast', 'Rau (Phở bò)', 5),
  ])
  expect(groups.map((group) => [group.meal, group.name, group.calories, group.foods.map((item) => item.name)])).toEqual([
    ['breakfast', 'Phở bò', 438, ['Bánh phở', 'Bò']],
    ['breakfast', 'Cà phê', 100, ['Cà phê']],
    ['breakfast', 'Rau (Phở bò)', 5, ['Rau (Phở bò)']],
    ['lunch', 'Cơm (Cơm tấm)', 100, ['Cơm (Cơm tấm)']],
    ['dinner', 'Táo', 100, ['Táo']],
  ])
  // Two bowls in one meal are two dishes.
  const twice = ['Bánh phở (Phở bò)', 'Bò (Phở bò)', 'Bánh phở (Phở bò)', 'Bò (Phở bò)'].map((name) => food('lunch', name))
  expect(groupFoods(twice).map((group) => group.foods.length)).toEqual([2, 2])
})

test('the meal follows the hour', () => {
  expect([9, 10, 13, 14, 16, 17, 20, 21].map(mealAt)).toEqual([
    'breakfast', 'lunch', 'lunch', 'snack', 'snack', 'dinner', 'dinner', 'snack',
  ])
})
