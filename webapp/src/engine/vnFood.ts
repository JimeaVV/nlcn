import { csvNumber, parseCsv } from './csv'
import { type FoodVariants, parseFoodVariants } from './foodVariant'

export type Language = 'vi' | 'en'

/** Nutrition per 100 g. */
export interface Per100g {
  kcal: number
  protein: number
  carbs: number
  fat: number
}

/**
 * One component, or a dish "base" such as broth (codes starting `_base_`).
 * Values stay null until they are filled from a cited source.
 */
export interface VnComponent {
  code: string
  nameVi: string
  nameEn: string
  kcal: number | null
  protein: number | null
  carbs: number | null
  fat: number | null
  /** A natural unit such as "quả" for eggs, and its weight in grams. */
  unitNameVi: string | null
  unitGrams: number | null
}

/** A food the diary logs by weight. */
export interface DiaryFood extends Per100g {
  name: string
  /** Text to match a search against, in both languages. */
  search: string
  unitGrams: number | null
  unitNameVi: string | null
  /** "group|part|skin|style" for a food_variants.csv row. */
  variant?: string
}

export interface VnDishPart {
  component: string
  defaultGrams: number | null
  defaultUnits: number | null
}

export interface VnDish {
  code: string
  nameVi: string
  nameEn: string
  parts: VnDishPart[]
}

export interface VnFoodData {
  components: Map<string, VnComponent>
  /** In contract order, which is also the model's output order. */
  dishes: VnDish[]
  dishByCode: Map<string, VnDish>
  variants: FoodVariants
}

export const isBase = (component: VnComponent) => component.code.startsWith('_base_')

export const hasNutrition = (component: VnComponent): component is VnComponent & Per100g =>
  component.kcal !== null && component.protein !== null && component.carbs !== null && component.fat !== null

export const nameOf = (item: { nameVi: string; nameEn: string }, language: Language) =>
  language === 'vi' ? item.nameVi : item.nameEn

/** Grams of one part in one serving. */
export const partGrams = (part: VnDishPart, component: VnComponent) =>
  part.defaultGrams ?? (part.defaultUnits ?? 1) * (component.unitGrams ?? 100)

/** Components that can be added to any dish (bases excluded). */
export const addableComponents = (data: VnFoodData) =>
  [...data.components.values()].filter((component) => !isBase(component))

export function componentToFood(component: VnComponent & Per100g, language: Language): DiaryFood {
  const { nameVi, nameEn, kcal, protein, carbs, fat, unitGrams, unitNameVi } = component
  return { name: nameOf(component, language), search: `${nameVi} ${nameEn}`, kcal, protein, carbs, fat, unitGrams, unitNameVi }
}

export interface VnTables {
  components: string
  dishes: string
  dishNames: string
  variants?: string
}

export function parseVnFoodData(tables: VnTables): VnFoodData {
  const components = new Map<string, VnComponent>()
  for (const row of parseCsv(tables.components)) {
    components.set(row['code']!, {
      code: row['code']!,
      nameVi: row['name_vi']!,
      nameEn: row['name_en']!,
      kcal: csvNumber(row['kcal_per_100g']),
      protein: csvNumber(row['protein_g']),
      carbs: csvNumber(row['carb_g']),
      fat: csvNumber(row['fat_g']),
      unitNameVi: row['unit_name_vi'] || null,
      unitGrams: csvNumber(row['unit_grams']),
    })
  }
  const parts = new Map<string, VnDishPart[]>()
  for (const row of parseCsv(tables.dishes)) {
    const component = row['component']!
    if (!components.has(component)) throw new Error(`Unknown component in dishes.csv: ${component}`)
    const list = parts.get(row['dish']!) ?? []
    list.push({
      component,
      defaultGrams: csvNumber(row['default_grams']),
      defaultUnits: csvNumber(row['default_units']),
    })
    parts.set(row['dish']!, list)
  }
  const dishes = parseCsv(tables.dishNames).map(
    (row): VnDish => ({
      code: row['code']!,
      nameVi: row['name_vi']!,
      nameEn: row['name_en']!,
      parts: parts.get(row['code']!) ?? [],
    }),
  )
  return {
    components,
    dishes,
    dishByCode: new Map(dishes.map((dish) => [dish.code, dish])),
    variants: parseFoodVariants(tables.variants ?? ''),
  }
}
