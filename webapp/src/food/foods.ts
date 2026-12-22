import { csvNumber, parseCsv } from '../engine/csv'
import { hasNutrition, isBase, partGrams, type Per100g, type VnFoodData } from '../engine/vnFood'
import { tidy } from './text'

export type FoodKind = 'food' | 'drink'

export interface Serving {
  /** Vietnamese name of the portion: "ly", "chén", "phần". */
  name: string
  grams: number
}

/** One food someone can log, whatever table it comes from. */
export interface FoodEntry extends Per100g {
  /**
   * `d:pho_bo` a dish of vn_food with its components, `c:suon_nuong` one of
   * those components, `u2705384` a USDA row, `v_cacao_sua_da` a recipe.
   */
  id: string
  nameVi: string
  nameEn: string
  /** Other names that mean this very food. */
  aliases: string[]
  /** Names of similar foods or brands: a fair suggestion, never a sure match. */
  near: string[]
  kind: FoodKind
  category: string
  /** Grams per ml; null for food that is not poured. */
  density: number | null
  /** The usual portion first; never empty. */
  servings: Serving[]
  /** `recipe` numbers are estimates and the screen must say so. */
  basis: 'measured' | 'recipe'
  source: string
  /** Set for dishes: their default parts are in VnFoodData. */
  dish: string | null
}

export interface FoodTables {
  /** assets/data/foods/foods.csv and dishes.csv. */
  foods: string
  dishes: string
}

const list = (text: string | undefined) => (text ? text.split(';').filter(Boolean) : [])

function servings(text: string): Serving[] {
  return list(text).map((part) => {
    const colon = part.lastIndexOf(':')
    return { name: part.slice(0, colon), grams: Number(part.slice(colon + 1)) }
  })
}

function required(row: Record<string, string>, column: string): number {
  const value = csvNumber(row[column])
  if (value === null) throw new Error(`foods.csv: ${row['id']} has no ${column}`)
  return value
}

/** Every loggable food: dishes, their components, recipes, then USDA rows. */
export function parseFoods(tables: FoodTables, vn: VnFoodData): FoodEntry[] {
  const entries: FoodEntry[] = []
  for (const row of parseCsv(tables.dishes)) {
    const dish = vn.dishByCode.get(row['code']!)
    if (!dish) throw new Error(`dishes.csv: unknown dish ${row['code']}`)
    const total = { kcal: 0, protein: 0, carbs: 0, fat: 0 }
    let grams = 0
    for (const part of dish.parts) {
      const component = vn.components.get(part.component)!
      if (!hasNutrition(component)) continue
      const weight = partGrams(part, component)
      grams += weight
      for (const key of ['kcal', 'protein', 'carbs', 'fat'] as const) total[key] += (component[key] * weight) / 100
    }
    if (grams === 0) continue
    const per100 = (value: number) => (value * 100) / grams
    entries.push({
      id: `d:${dish.code}`,
      nameVi: dish.nameVi,
      nameEn: dish.nameEn,
      aliases: list(row['aliases']),
      near: [],
      kind: row['kind'] as FoodKind,
      category: row['category']!,
      kcal: per100(total.kcal),
      protein: per100(total.protein),
      carbs: per100(total.carbs),
      fat: per100(total.fat),
      density: row['kind'] === 'drink' ? 1.03 : null,
      servings: [{ name: 'phần', grams }],
      basis: 'recipe',
      source: `vn_food/dishes.csv: ${dish.parts.map((part) => part.component).join(', ')}`,
      dish: dish.code,
    })
  }

  const rows = parseCsv(tables.foods).map(
    (row): FoodEntry => ({
      id: row['id']!,
      nameVi: row['name_vi']!,
      nameEn: row['name_en']!,
      aliases: list(row['aliases']),
      near: list(row['near']),
      kind: row['kind'] as FoodKind,
      category: row['category']!,
      kcal: required(row, 'kcal'),
      protein: required(row, 'protein'),
      carbs: required(row, 'carbs'),
      fat: required(row, 'fat'),
      density: csvNumber(row['density']),
      servings: servings(row['servings']!),
      basis: row['basis'] as FoodEntry['basis'],
      source: row['source']!,
      dish: null,
    }),
  )

  const taken = new Set([...entries, ...rows].flatMap((entry) => [entry.nameVi, ...entry.aliases].map(tidy)))
  for (const component of vn.components.values()) {
    // "Mì / hủ tiếu / sợi khác" is a group, not a food to look up by name.
    if (isBase(component) || !hasNutrition(component) || component.nameVi.split(' / ').length > 2) continue
    if (component.nameVi.split(' / ').every((name) => taken.has(tidy(name)))) continue
    const { code, nameVi, nameEn, kcal, protein, carbs, fat, unitNameVi, unitGrams } = component
    entries.push({
      id: `c:${code}`,
      nameVi,
      nameEn,
      aliases: [],
      near: [],
      kind: 'food',
      category: 'main',
      kcal,
      protein,
      carbs,
      fat,
      density: null,
      servings: [{ name: unitNameVi ?? 'phần', grams: unitGrams ?? 100 }],
      basis: 'recipe',
      source: `vn_food/components.csv: ${code}`,
      dish: null,
    })
  }
  return [...entries, ...rows]
}
