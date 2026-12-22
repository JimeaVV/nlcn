// Generated from webapp/src/food/foods.ts by tool/food_db/sync_matcher.mjs: edit that file.
import { csvNumber, parseCsv } from './csv.js'
import { hasNutrition, isBase, partGrams,                               } from './vnFood.js'
import { tidy } from './text.js'

                                                        

/** One food someone can log, whatever table it comes from. */

const list = (text                    ) => (text ? text.split(';').filter(Boolean) : [])

function servings(text        )            {
  return list(text).map((part) => {
    const colon = part.lastIndexOf(':')
    return { name: part.slice(0, colon), grams: Number(part.slice(colon + 1)) }
  })
}

function required(row                        , column        )         {
  const value = csvNumber(row[column])
  if (value === null) throw new Error(`foods.csv: ${row['id']} has no ${column}`)
  return value
}

/** Every loggable food: dishes, their components, recipes, then USDA rows. */
export function parseFoods(tables            , vn            )              {
  const entries              = []
  for (const row of parseCsv(tables.dishes)) {
    const dish = vn.dishByCode.get(row['code'] )
    if (!dish) throw new Error(`dishes.csv: unknown dish ${row['code']}`)
    const total = { kcal: 0, protein: 0, carbs: 0, fat: 0 }
    let grams = 0
    for (const part of dish.parts) {
      const component = vn.components.get(part.component)
      if (!hasNutrition(component)) continue
      const weight = partGrams(part, component)
      grams += weight
      for (const key of ['kcal', 'protein', 'carbs', 'fat']         ) total[key] += (component[key] * weight) / 100
    }
    if (grams === 0) continue
    const per100 = (value        ) => (value * 100) / grams
    entries.push({
      id: `d:${dish.code}`,
      nameVi: dish.nameVi,
      nameEn: dish.nameEn,
      aliases: list(row['aliases']),
      near: [],
      kind: row['kind']            ,
      category: row['category'] ,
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
    (row)            => ({
      id: row['id'] ,
      nameVi: row['name_vi'] ,
      nameEn: row['name_en'] ,
      aliases: list(row['aliases']),
      near: list(row['near']),
      kind: row['kind']            ,
      category: row['category'] ,
      kcal: required(row, 'kcal'),
      protein: required(row, 'protein'),
      carbs: required(row, 'carbs'),
      fat: required(row, 'fat'),
      density: csvNumber(row['density']),
      servings: servings(row['servings'] ),
      basis: row['basis']                      ,
      source: row['source'] ,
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
