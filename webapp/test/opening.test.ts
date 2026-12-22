import { readdirSync, readFileSync, statSync } from 'node:fs'
import { expect, test } from 'vitest'
import { credits } from '../src/screens/opening/credits'
import { layers, menu, parts, whole } from '../src/screens/opening/pho'
import {
  anatomy,
  captions,
  flatten,
  follow,
  LENGTH,
  type Motion,
  settle,
  stillOpacity,
  stills,
  STOPS,
  surroundings,
  visibility,
  walk,
} from '../src/screens/opening/story'

const folder = new URL('../src/screens/opening/', import.meta.url)

/** Good enough for these files: quotes only around the last column. */
function table(name: string) {
  const text = readFileSync(new URL(`../../assets/data/vn_food/${name}.csv`, import.meta.url), 'utf8')
  const [head, ...rows] = text.trim().split(/\r?\n/)
  const names = head!.split(',')
  return rows.map((row) => {
    const cells = row.split(',')
    return Object.fromEntries(names.map((column, i) => [column, cells[i] ?? '']))
  })
}
const components = new Map(table('components').map((row) => [row['code']!, row]))
function serving(dish: string) {
  return table('dishes')
    .filter((row) => row['dish'] === dish)
    .map((row) => {
      const food = components.get(row['component']!)!
      const grams = row['default_grams'] ? Number(row['default_grams']) : Number(row['default_units']) * Number(food['unit_grams'])
      const of = (column: string) => (Number(food[column]) * grams) / 100
      return { code: row['component']!, grams, kcal: of('kcal_per_100g'), protein: of('protein_g'), carbs: of('carb_g'), fat: of('fat_g') }
    })
}
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)

test('every number in the bowl is the one in the nutrition files', () => {
  const pho = serving('pho_bo')
  expect(pho.map((part) => part.code).sort()).toEqual(layers.map((layer) => parts[layer].code).sort())
  for (const layer of layers) {
    const file = pho.find((part) => part.code === parts[layer].code)!
    expect(parts[layer].grams).toBe(file.grams)
    expect(parts[layer].kcal).toBeCloseTo(file.kcal, 2)
  }
  for (const key of ['grams', 'kcal', 'protein', 'carbs', 'fat'] as const) {
    expect(whole[key], key).toBeCloseTo(sum(pho.map((part) => part[key])), 2)
  }
  // The caption says that noodles are more than half of it.
  expect(parts.noodles.kcal / whole.kcal).toBeGreaterThan(0.5)
})

test('the menu in the alley shows servings from the nutrition files', () => {
  for (const dish of menu) expect(Math.round(sum(serving(dish.code).map((part) => part.kcal))), dish.code).toBe(dish.kcal)
})

test('the story only moves forward', () => {
  let before = { walk: 0, around: 0, flat: 0, settled: 0, anatomy: 0 }
  for (let s = 0; s <= LENGTH; s += 0.01) {
    const path = walk(s)
    const now = { walk: path, around: surroundings(path), flat: flatten(path), settled: settle(s), anatomy: anatomy(s) }
    for (const key of Object.keys(now) as (keyof typeof now)[]) expect(now[key], `${key} at ${s}`).toBeGreaterThanOrEqual(before[key])
    before = now
  }
  expect(before).toEqual({ walk: 1, around: 1, flat: 1, settled: 1, anatomy: 3 })
})

test('each stop shows its own words and nothing else, and its own still', () => {
  STOPS.forEach((s, i) => {
    captions.forEach((caption, j) => expect(visibility(caption, s), `${caption} at ${s}`).toBe(i === j ? 1 : 0))
    stills.forEach((still, j) => expect(stillOpacity(j, s), `${still} at ${s}`).toBe(j <= i ? 1 : 0))
  })
})

test('wheel steps of 100 px become one smooth movement', () => {
  const motion: Motion = { x: 0, v: 0 }
  const step = 100 / 900
  const path = [0]
  for (let frame = 0; frame < 240; frame++) {
    // A notch every 6 frames, 20 of them, then hands off.
    follow(motion, step * Math.min(20, Math.floor(frame / 6) + 1), 9, 1 / 60)
    path.push(motion.x)
  }
  const moves = path.slice(1).map((x, i) => x - path[i]!)
  const jolts = moves.slice(1).map((move, i) => Math.abs(move - moves[i]!))
  expect(Math.min(...moves)).toBeGreaterThanOrEqual(0)
  expect(Math.max(...moves)).toBeLessThan(step / 4)
  expect(Math.max(...jolts)).toBeLessThan(step / 12)
  expect(motion).toEqual({ x: step * 20, v: 0 })
})

test('following does not depend on the frame rate', () => {
  const at = (rate: number) => {
    const motion: Motion = { x: 0, v: 0 }
    for (let i = 0; i < rate / 4; i++) follow(motion, 1, 9, 1 / rate)
    return motion.x
  }
  expect(at(20)).toBeCloseTo(at(120), 6)
})

test('the scanned model is credited with links to source and licence', () => {
  expect(credits.map((credit) => credit.author)).toEqual(['EGFoodScans'])
  for (const credit of credits) {
    expect(credit.url).toMatch(/^https:\/\/sketchfab\.com\//)
    expect(credit.licenceUrl).toBe('https://creativecommons.org/licenses/by/4.0/')
    expect(credit.changes.vi && credit.changes.en).toBeTruthy()
  }
  // Settings shows them without loading the scene.
  expect(readFileSync(new URL('credits.ts', folder), 'utf8')).not.toMatch(/^import/m)
})

test('every file is listed in ASSETS.md, and small', () => {
  const list = readFileSync(new URL('ASSETS.md', folder), 'utf8')
  const files = readdirSync(new URL('assets/', folder))
  for (const file of files) {
    const stem = file.replace(/(-s|_d)?\.\w+$/, '')
    expect(list.includes(stem), file).toBe(true)
  }
  expect(sum(files.map((file) => statSync(new URL(`assets/${file}`, folder)).size))).toBeLessThan(5.5e6)
})
