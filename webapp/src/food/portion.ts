import { isBase, partGrams, type VnComponent, type VnDish, type VnFoodData } from '../engine/vnFood'
import type { FoodEntry } from './foods'
import { wordsOf } from './text'

/**
 * Ice takes up part of a glass. USDA drinks are weighed without it: 23 g of
 * an iced fluid ounce of cola is drink against 31 g without ice (FNDDS
 * 2710541), so 0.75. Our own recipes already count the ice as water.
 */
export const icedShare = 23 / 31

/** What the scan estimates about the amount: grams, or ml for a drink or soup. */
export interface ScannedAmount {
  grams: number | null
  ml: number | null
  iced: boolean
}

/** Grams of [food] to log; null when the scan gave no usable amount. */
export function amountInGrams(food: FoodEntry, amount: ScannedAmount): number | null {
  if (amount.ml !== null && amount.ml > 0) {
    // Soup and other food poured into a bowl weighs about as much as water.
    const share = amount.iced && food.kind === 'drink' && food.basis === 'measured' ? icedShare : 1
    return Math.round(amount.ml * (food.density ?? 1) * share)
  }
  return amount.grams !== null && amount.grams > 0 ? Math.round(amount.grams) : null
}

/** Energy and macros of an amount of a food. */
export function nutritionFor(food: FoodEntry, grams: number) {
  const of = (per100: number) => (per100 * grams) / 100
  return { kcal: of(food.kcal), protein: of(food.protein), carbs: of(food.carbs), fat: of(food.fat) }
}

/** Something the scan saw in a mixed dish. */
export interface ScannedPart {
  nameVi: string
  nameEn: string
  grams: number | null
}

/** One component of a dish with its grams, ready for the diary. */
export interface FoodPart {
  component: VnComponent
  grams: number
}

/** Shared words of two names, 0 to 1. */
function likeness(a: string, b: string): number {
  const left = wordsOf(a)
  const right = wordsOf(b)
  const all = [...left, ...right].reduce((sum, word) => sum + word.weight, 0)
  const both = left
    .filter((word) => right.some((other) => other.exact === word.exact))
    .reduce((sum, word) => sum + 2 * word.weight, 0)
  return all > 0 ? both / all : 0
}

/**
 * The components of a dish for the amount in the photo. A component the scan
 * saw takes its grams from there; the others share what is left of [total] in
 * the proportions of the usual serving.
 */
export function dishParts(dish: VnDish, vn: VnFoodData, seen: ScannedPart[], total: number | null): FoodPart[] {
  const usual = dish.parts.map((part) => {
    const component = vn.components.get(part.component)!
    return { component, grams: partGrams(part, component) }
  })
  const seenGrams = new Map<string, number>()
  for (const part of seen) {
    if (part.grams === null) continue
    const names = ({ component }: FoodPart) =>
      isBase(component)
        ? 0
        : Math.max(
            ...component.nameVi.split(' / ').map((name) => likeness(part.nameVi, name)),
            ...component.nameEn.split(' / ').map((name) => likeness(part.nameEn, name)),
          )
    const best = usual.toSorted((a, b) => names(b) - names(a))[0]
    if (!best || names(best) < 0.5) continue
    seenGrams.set(best.component.code, (seenGrams.get(best.component.code) ?? 0) + part.grams)
  }
  const sum = (all: number[]) => all.reduce((left, right) => left + right, 0)
  const usualTotal = sum(usual.map((part) => part.grams))
  const wanted = total ?? usualTotal
  const seenTotal = sum([...seenGrams.values()])
  const unseenUsual = sum(usual.filter((part) => !seenGrams.has(part.component.code)).map((part) => part.grams))
  // When the parts seen leave no room for the rest, all of them shrink alike.
  const fits = unseenUsual > 0 && seenTotal < wanted
  const unseenScale = fits ? (wanted - seenTotal) / unseenUsual : wanted / usualTotal
  const grams = usual.map((part) => seenGrams.get(part.component.code) ?? part.grams * unseenScale)
  const scale = wanted / sum(grams)
  return usual.map(({ component }, i) => ({ component, grams: Math.round(grams[i]! * scale) }))
}
