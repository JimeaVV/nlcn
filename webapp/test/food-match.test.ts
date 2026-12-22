import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { parseVnFoodData } from '../src/engine/vnFood'
import { FoodIndex } from '../src/food/foodIndex'
import { parseFoods } from '../src/food/foods'
import { loadFoodIndex, type Confidence } from '../src/food/index'
import { match } from '../src/food/match'
import { amountInGrams, dishParts, icedShare, nutritionFor } from '../src/food/portion'
import { parseScan, resolveScan } from '../src/food/scan'

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
const vn = parseVnFoodData({
  components: read('assets/data/vn_food/components.csv'),
  dishes: read('assets/data/vn_food/dishes.csv'),
  dishNames: read('assets/data/vn_food/dish_names.csv'),
})
const index = new FoodIndex(
  parseFoods({ foods: read('assets/data/foods/foods.csv'), dishes: read('assets/data/foods/dishes.csv') }, vn),
)
const food = (id: string) => index.byId.get(id)!
const names = (text: string) => index.search(text).map((entry) => entry.nameVi)
const find = (nameVi: string, nameEn: string, terms: string[] = [], kind: 'food' | 'drink' = 'food') =>
  match(index, { nameVi, nameEn, terms, kind })

describe('the list', () => {
  test('holds at least 1,500 foods with Vietnamese names, the 91 dishes, and a source for each', () => {
    expect(index.entries.filter((entry) => /[^\u0000-\u007f]/.test(entry.nameVi)).length).toBeGreaterThan(1500)
    expect(index.entries.filter((entry) => entry.dish).length).toBe(vn.dishes.length)
    expect(index.byId.size).toBe(index.entries.length)
    for (const entry of index.entries) {
      expect(entry.source, entry.id).not.toBe('')
      expect(entry.servings.length, entry.id).toBeGreaterThan(0)
      expect(entry.kcal, entry.id).toBeGreaterThanOrEqual(0)
    }
  })

  test('is loaded on demand, once', async () => {
    const loaded = await loadFoodIndex(vn)
    expect(loaded.entries.length).toBe(index.entries.length)
    expect(await loadFoodIndex(vn)).toBe(loaded)
  })
})

describe('search', () => {
  test('works without accents, in English and while typing', () => {
    expect(names('ca cao')[0]).toMatch(/Cacao/)
    expect(names('pho bo')[0]).toBe('Phở bò')
    expect(names('iced cocoa')).toContain('Cacao sữa đá')
    expect(names('sinh to b')).toContain('Sinh tố bơ')
    expect(names('thit lon').some((name) => /heo/i.test(name))).toBe(true)
  })

  test('takes regional names and spellings', () => {
    expect(names('sầu riêng')[0]).toBe('Sầu riêng')
    expect(names('ngô luộc').some((name) => /Bắp/.test(name))).toBe(true)
    expect(names('socola').some((name) => /sô-cô-la/i.test(name))).toBe(true)
  })

  test('gives nothing for nothing', () => {
    expect(names('')).toEqual([])
    expect(names('xyzzyqwv')).toEqual([])
  })
})

describe('match', () => {
  test('a glass of cocoa is cocoa', () => {
    const cocoa = find('Cacao sữa đá', 'Iced cocoa with milk', ['cacao', 'cocoa'], 'drink')
    expect(cocoa.confidence).toBe('sure')
    expect(cocoa.best?.nameVi).toBe('Cacao sữa đá')
    expect(find('Ly ca cao', 'Cocoa drink', [], 'drink').best?.nameVi).toMatch(/Cacao/)
  })

  test('a pumpkin soup is not sour fish soup', () => {
    const soup = find('Súp bí đỏ', 'Pumpkin soup', ['súp kem bí đỏ'])
    expect(soup.best?.nameVi).toMatch(/bí đỏ/i)
    expect(soup.best?.nameVi).not.toMatch(/chua/i)
  })

  test('"me" (tamarind) is not "mè" (sesame)', () => {
    expect(find('Mè', 'Sesame seeds').best?.nameEn).toMatch(/sesame/i)
    expect(find('Me', 'Tamarind').best?.nameEn).toMatch(/tamarind/i)
  })

  test('a similar brand is only a suggestion', () => {
    expect(find('Milo đá', 'Iced Milo', ['milo'], 'drink').confidence).toBe('check')
  })

  test('an unknown food gets no numbers', () => {
    const unknown = find('Quả cóc', 'Ambarella')
    expect(unknown.confidence).toBe('none')
    expect(unknown.best).toBeNull()
  })

  test('the second look can choose, refuse, or name an id we do not have', () => {
    const item = { nameVi: 'Sinh tố thanh long', nameEn: 'Dragon fruit smoothie', terms: [], kind: 'drink' as const }
    const chosen = match(index, item, 'v_sinh_to_dau')
    expect([chosen.best?.id, chosen.confidence]).toEqual(['v_sinh_to_dau', 'check'])
    const refused = match(index, item, 'none')
    expect(refused.best).toBeNull()
    expect(refused.alternatives.length).toBeGreaterThan(0)
    expect(match(index, item, 'made-up')).toEqual(match(index, item))
  })
})

describe('portions', () => {
  test('ml become grams, ice taken off only where the numbers leave it out', () => {
    const recipe = food('v_cacao_sua_da')
    const amount = { grams: null, ml: 300, iced: true }
    expect(amountInGrams(recipe, amount)).toBe(Math.round(300 * recipe.density!))
    const cola = index.entries.find((entry) => entry.nameVi === 'Nước ngọt cola')!
    expect(cola.basis).toBe('measured')
    expect(amountInGrams(cola, amount)).toBe(Math.round(300 * cola.density! * icedShare))
    expect(amountInGrams(cola, { grams: null, ml: null, iced: false })).toBeNull()
    expect(nutritionFor(cola, 200).kcal).toBeCloseTo(cola.kcal * 2)
  })

  test('the parts of a dish follow what was seen and add up to the total', () => {
    const dish = vn.dishByCode.get('com_tam')!
    const usual = dishParts(dish, vn, [], null)
    const rice = usual.find((part) => part.component.code === 'com')!
    const total = usual.reduce((sum, part) => sum + part.grams, 0)
    const seen = [{ nameVi: 'Cơm', nameEn: 'Rice', grams: 100 }]
    const parts = dishParts(dish, vn, seen, total)
    expect(rice.grams).not.toBe(100)
    expect(parts.find((part) => part.component.code === 'com')!.grams).toBe(100)
    const near = (sum: number) => Math.abs(sum - total) <= parts.length
    expect(near(parts.reduce((sum, part) => sum + part.grams, 0))).toBe(true)
    // More rice than the whole dish: everything shrinks to the total.
    const crowded = dishParts(dish, vn, [{ ...seen[0]!, grams: total * 2 }], total)
    expect(near(crowded.reduce((sum, part) => sum + part.grams, 0))).toBe(true)
    expect(crowded.every((part) => part.grams > 0)).toBe(true)
  })
})

describe('a scan answer', () => {
  const answer = (items: object[]) => ({ v: 2, model: 'haiku', items })
  const cocoa = {
    name_vi: 'Cacao sữa đá', name_en: 'Iced cocoa with milk', terms: ['cacao'], kind: 'drink', prep: 'iced', parts: [],
    amount: 320, unit: 'ml', iced: true, cue: 'ly thủy tinh', confidence: 'high', choice: null,
  }
  const resolve = (item: object) => resolveScan(index, vn, parseScan(answer([item])))[0]!

  test('becomes foods with grams', () => {
    const found = resolve(cocoa)
    expect([found.best?.nameVi, found.confidence]).toEqual(['Cacao sữa đá', 'sure'])
    expect(found.grams).toBeGreaterThan(300)
    expect(found.parts).toEqual([])
  })

  test('is never sure of a name the model was unsure of', () => {
    expect(resolve({ ...cocoa, confidence: 'low' }).confidence).toBe<Confidence>('check')
  })

  test('gives a Vietnamese dish its components', () => {
    const found = resolve({
      ...cocoa, name_vi: 'Phở bò', name_en: 'Beef pho', terms: [], kind: 'food', amount: 600, unit: 'g', iced: false,
      parts: [{ name_vi: 'Bánh phở', name_en: 'Rice noodles', grams: 200 }],
    })
    expect(found.best?.id).toBe('d:pho_bo')
    expect(found.parts.length).toBe(vn.dishByCode.get('pho_bo')!.parts.length)
  })

  test('has no grams when nothing matches', () => {
    const found = resolve({ ...cocoa, name_vi: 'Quả cóc', name_en: 'Ambarella', terms: [], kind: 'food', choice: 'none' })
    expect([found.best, found.grams]).toEqual([null, null])
  })

  test('must be a v2 answer', () => {
    expect(() => parseScan({ model: 'haiku', text: '{}' })).toThrow()
    expect(() => parseScan(null)).toThrow()
    expect(parseScan(answer([{}, 'x' as never]))).toHaveLength(1)
  })
})
