// Generated from webapp/src/engine/vnFood.ts by tool/food_db/sync_matcher.mjs: edit that file.
import { csvNumber, parseCsv } from './csv.js'
import {                    parseFoodVariants } from './foodVariant.js'

/** Nutrition per 100 g. */

/**
 * One component, or a dish "base" such as broth (codes starting `_base_`).
 * Values stay null until they are filled from a cited source.
 */

                                 

/** A food the diary logs by weight. */

export const isBase = (component             ) => component.code.startsWith('_base_')

export const hasNutrition = (component             )                                     =>
  component.kcal !== null && component.protein !== null && component.carbs !== null && component.fat !== null

export const nameOf = (item                                    , language          ) =>
  language === 'vi' ? item.nameVi : item.nameEn

/** Grams of one part in one serving. */
export const partGrams = (part            , component             ) =>
  part.defaultGrams ?? (part.defaultUnits ?? 1) * (component.unitGrams ?? 100)

/** Components that can be added to any dish (bases excluded). */
export const addableComponents = (data            ) =>
  [...data.components.values()].filter((component) => !isBase(component))

export function componentToFood(component                       , language          )            {
  const { nameVi, nameEn, kcal, protein, carbs, fat, unitGrams, unitNameVi } = component
  return { name: nameOf(component, language), search: `${nameVi} ${nameEn}`, kcal, protein, carbs, fat, unitGrams, unitNameVi }
}

export function parseVnFoodData(tables          )             {
  const components = new Map                     ()
  for (const row of parseCsv(tables.components)) {
    components.set(row['code'] , {
      code: row['code'] ,
      nameVi: row['name_vi'] ,
      nameEn: row['name_en'] ,
      kcal: csvNumber(row['kcal_per_100g']),
      protein: csvNumber(row['protein_g']),
      carbs: csvNumber(row['carb_g']),
      fat: csvNumber(row['fat_g']),
      unitNameVi: row['unit_name_vi'] || null,
      unitGrams: csvNumber(row['unit_grams']),
    })
  }
  const parts = new Map                      ()
  for (const row of parseCsv(tables.dishes)) {
    const component = row['component']
    if (!components.has(component)) throw new Error(`Unknown component in dishes.csv: ${component}`)
    const list = parts.get(row['dish'] ) ?? []
    list.push({
      component,
      defaultGrams: csvNumber(row['default_grams']),
      defaultUnits: csvNumber(row['default_units']),
    })
    parts.set(row['dish'] , list)
  }
  const dishes = parseCsv(tables.dishNames).map(
    (row)         => ({
      code: row['code'] ,
      nameVi: row['name_vi'] ,
      nameEn: row['name_en'] ,
      parts: parts.get(row['code'] ) ?? [],
    }),
  )
  return {
    components,
    dishes,
    dishByCode: new Map(dishes.map((dish) => [dish.code, dish])),
    variants: parseFoodVariants(tables.variants ?? ''),
  }
}
