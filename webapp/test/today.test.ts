import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { parseCsv } from '../src/engine/csv'
import type { FoodLogRow, MealSlot } from '../src/data/schema'
import { dishesOf, layoutCore, type Room, slabAt } from '../src/screens/today/core'
import { tileNames, tileOfCode, tileOfFood, tileUrl } from '../src/slices/tiles'

const values = { calories: 0, protein: 0, carbs: 0, fat: 0 }

describe('tiles', () => {
  const rows = parseCsv(readFileSync('../assets/data/vn_food/components.csv', 'utf8'))

  test('every component has a tile, found by code and by either name', () => {
    expect(rows.length).toBeGreaterThan(80)
    const wrong = rows.flatMap((row) => {
      const tile = tileOfCode(row['code']!)
      return ['name_vi', 'name_en']
        .map((name) => [row[name]!, tileOfFood(row[name]!, values), tile] as const)
        .filter(([, found]) => found !== tile)
    })
    expect(wrong).toEqual([])
  })
  test.each([
    ['Ức gà chín, bỏ da', 'ga'], ['Cánh gà chiên', 'chien'], ['Bò lúc lắc', 'bo'], ['Thịt bò (Phở bò)', 'bo'], ['Phở bò', 'soi'],
    ['Cà phê sữa đá', 'uong'], ['Cacao nóng', 'uong'], ['Súp cua', 'nuoc'], ['Sữa tươi', 'uong'], ['Cà chua', 'rau'], ['Cà rốt', 'cu'], ['Sữa chua', 'min'], ['Phô mai', 'min'], ['Bơ', 'mo'],
    ['Bánh mì thịt', 'banhmi'], ['Bún chả', 'soi'], ['Đậu phộng', 'cu'], ['Dầu ô liu', 'mo'], ['Cơm tấm', 'com'],
    ['chicken breast raw', 'ga'], ['watermelon', 'qua'], ['eggplant raw', 'rau'], ['egg white raw', 'trung'], ['olive oil', 'mo'],
    ['ground beef raw', 'bo'], ['salmon raw', 'ca'], ['potato raw', 'cu'],
  ])('%s looks like %s', (name, tile) => expect(tileOfFood(name, values)).toBe(tile)) // prettier-ignore

  test('an unknown name goes by what the food mostly is', () => {
    expect(tileOfFood('Xyz', { calories: 200, protein: 40, carbs: 5, fat: 2 })).toBe('ga')
    expect(tileOfFood('Xyz', { calories: 200, protein: 1, carbs: 2, fat: 21 })).toBe('mo')
    expect(tileOfFood('Xyz', { calories: 200, protein: 1, carbs: 48, fat: 0 })).toBe('com')
    expect(tileOfFood('Xyz', { grams: 300, calories: 40, protein: 1, carbs: 9, fat: 0 })).toBe('nuoc')
  })

  test('every tile has a picture', () => {
    for (const tile of tileNames) expect(tileUrl(tile)).toContain(tile)
  })
})

describe('the stack of the day', () => {
  const room: Room = { height: 426, rowHeight: 50, partHeight: 48, headroom: 0, maxRows: 5 }
  let id = 0
  const food = (food_name: string, meal: MealSlot, calories: number): FoodLogRow => ({
    id: ++id, logged_date: '2026-12-22', meal, food_name, grams: 100, calories, protein: 0, carbs: calories / 4, fat: 0,
    source: 'manual', confidence: null, created_at: '',
  }) // prettier-ignore
  const day = [food('Táo', 'dinner', 100), food('Bún (Bún chả)', 'lunch', 200), food('Rau (Bún chả)', 'lunch', 20), food('Chả (Bún chả)', 'lunch', 300)]
  const many = Array.from({ length: 25 }, (_, i) => food(`Món ${i}`, (['breakfast', 'lunch', 'snack', 'dinner'] as const)[i % 4]!, 100 + i))

  test('meals in the order of the day, the heaviest part at the foot', () => {
    const core = layoutCore(dishesOf(day), room, 2000, null)
    expect(core.slabs.map((slab) => slab.tile)).toHaveLength(4)
    expect(core.slabs.map((slab) => dishesOf(day).flatMap((dish) => dish.layers).find((layer) => layer.key === slab.key)!.name)).toEqual(['Chả', 'Bún', 'Rau', 'Táo'])
    expect(core.rows.map((row) => row.meal)).toEqual(['breakfast', 'lunch', 'snack', 'dinner'])
  })
  test('thickness is kcal: the stack ends where the day stands against the target', () => {
    const core = layoutCore(dishesOf(day), room, 2000, null)
    expect(core.top / core.mark!).toBeCloseTo(620 / 2000, 9)
    expect(core.slabs[0]!.h / core.slabs[1]!.h).toBeCloseTo(300 / 200, 9)
  })
  test('over target the stack goes through the frame and still fits', () => {
    const core = layoutCore(dishesOf(day), room, 400, null)
    expect(core.top / core.mark!).toBeCloseTo(620 / 400, 9)
    expect(core.top).toBeLessThanOrEqual(room.height)
  })
  test('an empty day and a day without a target', () => {
    expect(layoutCore([], room, 2000, null)).toMatchObject({ slabs: [], top: 0, eaten: 0 })
    expect(layoutCore([], room, 2000, null).rows).toHaveLength(4)
    expect(layoutCore(dishesOf(day), room, null, null).mark).toBeNull()
  })
  test('rows never overlap, also for 25 foods, which are gathered by meal', () => {
    for (const open of [null, { meal: 'breakfast' as const }]) {
      const core = layoutCore(dishesOf(many), room, 2000, open)
      expect(core.rows).toHaveLength(open ? 7 : 4)
      const size = open ? room.partHeight : room.rowHeight
      core.rows.forEach((row, i) => i && expect(row.y - core.rows[i - 1]!.y).toBeGreaterThanOrEqual(size - 1e-6))
      expect(core.rows[0]!.y).toBeGreaterThanOrEqual(size / 2 - 1e-6)
      expect(core.rows.at(-1)!.y).toBeLessThanOrEqual(core.height)
    }
  })
  test('an open dish stands apart, the rest is put away', () => {
    const dishes = dishesOf(day)
    const core = layoutCore(dishes, room, 2000, { dish: dishes[0]!.key })
    const parts = core.slabs.filter((slab) => slab.shown)
    expect(parts).toHaveLength(3)
    parts.forEach((slab, i) => i && expect(slab.y).toBeGreaterThan(parts[i - 1]!.y + parts[i - 1]!.h))
    expect(core.slabs).toHaveLength(4)
    expect(core.mark).toBeNull()
  })
  test('a tap on the front edge finds the slab there', () => {
    const core = layoutCore(dishesOf(day), room, 700, null)
    const [first, second] = core.slabs
    const drop = (70 / 2) * (Math.sin(0.62) + Math.cos(0.62)) * Math.sin(0.24)
    const edge = (70 / 2) * (Math.sin(0.62) - Math.cos(0.62))
    expect(slabAt(core, 70, edge, first!.y + first!.h / 2 - drop)?.key).toBe(first!.key)
    expect(slabAt(core, 70, edge, second!.y + second!.h / 2 - drop)?.key).toBe(second!.key)
    expect(slabAt(core, 70, 90, 50)).toBeNull()
    expect(slabAt(core, 70, 0, core.top + 80)).toBeNull()
  })
})
