import type { FoodValues } from '../../data/schema'
import { componentVariants, type FoodVariant, variantAsComponent } from '../../engine/foodVariant'
import { type Totals, sumTotals } from '../../engine/macroSplit'
import { hasNutrition, type Language, nameOf, type Per100g, type VnComponent, type VnFoodData } from '../../engine/vnFood'
import { amountInGrams, dishParts, type FoodEntry, type ResolvedFood, type ScannedFood } from '../../food'
import { variantEntry } from '../food/search'
import { countsOf, dishParts as usualParts, dishRows, foodRow, logName } from '../food/portions'

// The plate on the result page. Names and amounts may come from Claude; every
// kcal and gram of protein comes from the food list or from the person.

export const maxGrams = 5000

export interface PlatePart {
  key: number
  component: VnComponent & Per100g
  grams: number
  /** Not eaten: kept in the list, left out of the numbers. */
  off: boolean
}

export interface PlateItem {
  key: number
  /** What Claude said; null for a food the person added. */
  scanned: ScannedFood | null
  /**
   * null: the food is settled. check: one of [choices] may be it, the person
   * says which. none: the list does not have it. No numbers until it is null.
   */
  doubt: 'check' | 'none' | null
  choices: FoodEntry[]
  entry: FoodEntry | null
  /** One part for a single food. */
  parts: PlatePart[]
  /** A food typed in by hand, instead of [entry]. */
  typed: FoodValues | null
  /** False when the photo did not tell the amount and a usual serving is assumed. */
  amountKnown: boolean
}

let keys = 0
const nextKey = () => ++keys

const asComponent = (entry: FoodEntry): VnComponent & Per100g => ({
  code: entry.id.replace(/^c:/, ''),
  nameVi: entry.nameVi,
  nameEn: entry.nameEn,
  kcal: entry.kcal,
  protein: entry.protein,
  carbs: entry.carbs,
  fat: entry.fat,
  unitNameVi: entry.servings[0]!.name,
  unitGrams: entry.servings[0]!.grams,
})

/** The parts of a food in the amount that was seen, else in one usual serving. */
function partsOf(entry: FoodEntry, scanned: ScannedFood | null, vn: VnFoodData): { parts: PlatePart[]; amountKnown: boolean } {
  const seen = scanned && amountInGrams(entry, scanned)
  const grams = seen === null ? null : Math.min(seen, maxGrams)
  const part = (component: VnComponent & Per100g, grams: number): PlatePart => ({ key: nextKey(), component, grams, off: false })
  const dish = entry.dish === null ? undefined : vn.dishByCode.get(entry.dish)
  const parts = !dish
    ? [part(asComponent(entry), grams ?? countsOf(entry)[0]!.grams)]
    : grams === null
      ? usualParts(entry, vn)!.map(({ component, grams }) => part(component, grams))
      : dishParts(dish, vn, scanned!.parts, grams).flatMap(({ component, grams }) =>
          hasNutrition(component) && grams > 0 ? [part(component, grams)] : [],
        )
  return { parts, amountKnown: scanned === null || grams !== null }
}

/** Puts a food in place of what was there; the amount seen in the photo stays. */
export const settle = (item: PlateItem, entry: FoodEntry, vn: VnFoodData): PlateItem => ({
  ...item,
  ...partsOf(entry, item.scanned, vn),
  doubt: null,
  entry,
  typed: null,
})

const unique = (entries: FoodEntry[]) => [...new Map(entries.map((entry) => [entry.id, entry])).values()]

/** Only a sure match is filled in; the others wait for the person. */
export function plateOf(foods: readonly ResolvedFood[], vn: VnFoodData): PlateItem[] {
  return foods.map((food) => {
    const item: PlateItem = {
      key: nextKey(),
      scanned: food.scanned,
      doubt: food.best ? 'check' : 'none',
      choices: unique([...(food.best ? [food.best] : []), ...food.alternatives]).slice(0, 4),
      entry: null,
      parts: [],
      typed: null,
      amountKnown: true,
    }
    return food.confidence === 'sure' && food.best ? settle(item, food.best, vn) : item
  })
}

const byHand = { key: 0, scanned: null, doubt: null, choices: [], entry: null, parts: [], typed: null, amountKnown: true } satisfies PlateItem
export const itemOfEntry = (entry: FoodEntry, vn: VnFoodData): PlateItem => settle({ ...byHand, key: nextKey() }, entry, vn)
export const itemOfTyped = (typed: FoodValues, item: PlateItem = { ...byHand, key: nextKey() }): PlateItem => ({
  ...item,
  doubt: null,
  entry: null,
  parts: [],
  typed: { ...typed, food_name: logName(typed.food_name.trim()) },
})

/** Another dish for the same place on the plate: the choices again, the present one first. */
export const reopen = (item: PlateItem): PlateItem => ({
  ...item,
  doubt: 'check',
  choices: unique([...(item.entry ? [item.entry] : []), ...item.choices]).slice(0, 5),
})

export const itemName = (item: PlateItem, language: Language): string =>
  item.entry && !item.doubt
    ? nameOf(item.entry, language)
    : item.typed && !item.doubt
      ? item.typed.food_name
      : ((item.scanned && nameOf(item.scanned, language)) || item.scanned?.nameVi || '')

const round = (grams: number) => Math.round(grams * 10) / 10
export const eaten = (part: PlatePart) => (part.off ? 0 : round(part.grams))
export const itemGrams = (item: PlateItem) => item.parts.reduce((sum, part) => sum + eaten(part), 0)

/** The diary rows of one food; empty while it is in doubt. */
export function itemRows(item: PlateItem, language: Language): FoodValues[] {
  if (item.doubt) return []
  if (item.typed) return [item.typed]
  if (!item.entry) return []
  if (item.entry.dish === null) {
    const grams = itemGrams(item)
    return grams > 0 ? [foodRow(item.entry, grams, language)] : []
  }
  // All parts, so that a dish with one part left is not logged as the whole dish.
  return dishRows(item.entry, item.parts.map((part) => ({ component: part.component, grams: eaten(part) })), language)
}

export const plateRows = (items: readonly PlateItem[], language: Language) => items.flatMap((item) => itemRows(item, language))
export const plateTotals = (items: readonly PlateItem[]): Totals => sumTotals(plateRows(items, 'vi'))

/** The whole food more or less, every part in the same proportion. */
export function resize(item: PlateItem, factor: number): PlateItem {
  if (item.typed) {
    const { food_name, grams, calories, protein, carbs, fat } = item.typed
    const typed = {
      food_name,
      grams: grams === null ? null : round(grams * factor),
      calories: calories * factor,
      protein: protein * factor,
      carbs: carbs * factor,
      fat: fat * factor,
    }
    return typed.calories > 10_000 || (typed.grams ?? 0) > maxGrams ? item : { ...item, typed }
  }
  const total = itemGrams(item)
  const by = total > 0 ? Math.min(factor, maxGrams / total) : factor
  return { ...item, parts: item.parts.map((part) => ({ ...part, grams: part.grams * by })) }
}

export const resizeTo = (item: PlateItem, grams: number) => (itemGrams(item) > 0 ? resize(item, grams / itemGrams(item)) : item)

export const changePart = (item: PlateItem, key: number, change: Partial<PlatePart>): PlateItem => ({
  ...item,
  parts: item.parts.map((part) => (part.key === key ? { ...part, ...change } : part)),
})

/** A single food joins a dish as one more part. */
export const addPart = (item: PlateItem, food: FoodEntry): PlateItem => ({
  ...item,
  parts: [...item.parts, { key: nextKey(), component: asComponent(food), grams: countsOf(food)[0]!.grams, off: false }],
})

/** Which cuts and ways of cooking a part can be narrowed down to, if any. */
export const variantsFor = (part: PlatePart) => componentVariants[part.component.code]

/** The same part with the numbers of one cut; the grams stay. */
export function refine(item: PlateItem, key: number, variant: FoodVariant): PlateItem {
  const { nameVi, nameEn } = variantEntry(variant)
  const part = item.parts.find((part) => part.key === key)!
  const component = variantAsComponent(variant, part.component, nameVi, nameEn) as VnComponent & Per100g
  const refined = changePart(item, key, { component })
  return item.entry!.dish === null ? { ...refined, entry: variantEntry(variant) } : refined
}

/** Grams of one tap on + or −: about a fifth of a usual serving, in round numbers. */
export const stepFor = (serving: number) =>
  [5, 10, 20, 25, 50, 100].reduce((best, step) => (Math.abs(step - serving / 5) < Math.abs(best - serving / 5) ? step : best))

/** The next round amount up or down; never 0. */
export function stepped(amount: number, step: number, direction: 1 | -1): number {
  const steps = amount / step
  const next = (direction > 0 ? Math.floor(steps + 1e-9) + 1 : Math.ceil(steps - 1e-9) - 1) * step
  return next > 0 ? next : Math.min(amount, step)
}

/** Heights of the blocks: the same scale for the whole plate, so thicker is always more kcal. */
export const thickness = (calories: number, most: number, tallest = 54) =>
  calories <= 0 || most <= 0 ? 2 : Math.max(2, Math.round((calories / most) * tallest))
