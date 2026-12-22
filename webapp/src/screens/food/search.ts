import type { VnFoodData } from '../../engine/vnFood'
import { type FoodVariant, variantGroups, variantLabel } from '../../engine/foodVariant'
import { FoodIndex } from '../../food/foodIndex'
import type { FoodEntry } from '../../food/foods'
import { hasAccents, plainReadings, stripAccents, tidy, type Word, wordsOf } from '../../food/text'

// What the search box answers. It runs in a worker (searchWorker.ts), so it
// must not touch the page.

export interface FoundFood {
  entry: FoodEntry
  /** The other name that matched, when it is not the one shown. */
  via: string | null
}

export interface SearchResult {
  /** Every word typed is in the name. */
  exact: FoundFood[]
  /** Shares some words, or a spelling: to be shown as "similar", never as the answer. */
  close: FoundFood[]
  /** When nothing matches: shorter searches that do find something. */
  shorter: string[]
}

export const skinNames = {
  vi: { '': '', bo_da: 'bỏ da', ca_da: 'cả da' },
  en: { '': '', bo_da: 'skinless', ca_da: 'with skin' },
} as const

/** A cut and way of cooking as a food of the list. */
export function variantEntry(variant: FoodVariant): FoodEntry {
  const { kcal, protein, carbs, fat, unitGrams, unitNameVi } = variant
  return {
    id: `x:${variant.group}|${variant.key}`,
    nameVi: variantLabel(variant, 'vi', (skin) => skinNames.vi[skin]),
    nameEn: variantLabel(variant, 'en', (skin) => skinNames.en[skin]),
    aliases: [],
    near: [],
    kind: 'food',
    category: 'main',
    kcal,
    protein,
    carbs,
    fat,
    density: null,
    servings: [unitGrams ? { name: unitNameVi ?? 'phần', grams: unitGrams } : { name: 'phần', grams: 100 }],
    basis: 'measured',
    source: `vn_food/food_variants.csv: ${variant.group}|${variant.key}`,
    dish: null,
  }
}

/** "Ức gà, bỏ da, luộc / hầm" is looked up as "Ức gà bỏ da luộc" and "Ức gà bỏ da hầm". */
function variantForIndex(variant: FoodVariant): FoodEntry {
  const names = (part: string, skin: string, style: string) =>
    (variant.style === 'chin' ? [''] : style.split(' / ')).map((one) => [part, skin, one].filter(Boolean).join(' ').replaceAll(' / ', ' '))
  const vi = names(variant.partVi, skinNames.vi[variant.skin], variant.styleVi)
  const en = names(variant.partEn, skinNames.en[variant.skin], variant.styleEn)
  return { ...variantEntry(variant), nameVi: vi[0]!, nameEn: en[0]!, aliases: [...vi.slice(1), ...en.slice(1)] }
}

/**
 * 2: every word. 1: all but a portion word, or an accent that is missing or
 * still being typed. 0: less.
 */
function fit(query: readonly Word[], accents: boolean, name: string, vietnamese: boolean): 0 | 1 | 2 {
  const words = wordsOf(name)
  const marked = vietnamese || hasAccents(name)
  const used = new Set<number>()
  let level: 1 | 2 = 2
  for (const [i, word] of query.entries()) {
    const last = i === query.length - 1
    const at = (test: (candidate: Word) => boolean) => words.findIndex((candidate, j) => !used.has(j) && test(candidate))
    let position: number
    if (accents) {
      position = at((c) => c.exact === word.exact)
      if (position < 0 && last) position = at((c) => c.exact.startsWith(word.exact))
      if (position < 0 && marked) {
        if (last) position = at((c) => c.plain.startsWith(word.plain))
        else if (word.exact === word.plain) position = at((c) => c.plain === word.plain)
        if (position >= 0) level = 1
      }
    } else {
      const other = plainReadings.get(word.plain)
      position = at((c) => c.plain === word.plain || c.plain === other)
      if (position < 0 && last) position = at((c) => c.plain.startsWith(word.plain))
    }
    if (position >= 0) used.add(position)
    else if (word.weight < 1 && query.length > 1) level = 1
    else return 0
  }
  return level
}

const exactLimit = 80
const closeLimit = 8

export class FoodSearch {
  readonly #index: FoodIndex
  readonly #variants: FoodIndex
  readonly #variantById: Map<string, FoodEntry>

  constructor(index: FoodIndex, vn: VnFoodData) {
    const all = variantGroups.flatMap((group) => vn.variants[group])
    this.#index = index
    this.#variants = new FoodIndex(all.map(variantForIndex))
    this.#variantById = new Map(all.map((variant) => [`x:${variant.group}|${variant.key}`, variantEntry(variant)]))
  }

  search(text: string): SearchResult {
    const result = this.#find(text)
    if (result.exact.length > 0) return { ...result, shorter: [] }
    // "phở cá sấu" has no match, but "phở" does. Longest first.
    const typed = tidy(text).split(' ').slice(0, 6)
    const shorter: string[] = []
    for (let size = typed.length - 1; size > 0 && shorter.length === 0; size--) {
      for (let from = 0; from + size <= typed.length; from++) {
        const part = typed.slice(from, from + size).join(' ')
        if (part.length > 1 && !shorter.includes(part) && this.#find(part).exact.length > 0) shorter.push(part)
      }
    }
    return { ...result, shorter: shorter.slice(0, 3) }
  }

  #find(text: string): Omit<SearchResult, 'shorter'> {
    const query = tidy(text)
    const words = wordsOf(query)
    if (words.length === 0) return { exact: [], close: [] }
    const accents = hasAccents(query)
    const rate = (entry: FoodEntry) => {
      let best: { level: 0 | 1 | 2; via: string | null } = { level: 0, via: null }
      const names = [
        ...entry.nameVi.split(' / ').map((name) => [name, true, false] as const),
        ...entry.nameEn.split(' / ').map((name) => [name, false, false] as const),
        ...entry.aliases.map((name) => [name, false, true] as const),
      ]
      for (const [name, vietnamese, alias] of names) {
        const level = fit(words, accents, name, vietnamese)
        if (level > best.level) best = { level, via: alias ? name : null }
        if (level === 2) break
      }
      return { entry, ...best }
    }
    const found = this.#index.search(query, 120)
    // Half-typed accents ("phơ" on the way to "phở") match no word yet.
    if (accents) for (const entry of this.#index.search(stripAccents(query), 60)) if (!found.includes(entry)) found.push(entry)
    const rated = found.map(rate)
    const variants = this.#variants.search(query, 8).map(rate)
    const own = (level: number) => {
      const main = rated.filter((item) => item.level === level)
      const cuts = variants
        .filter((item) => item.level === level)
        .map((item) => ({ ...item, via: null, entry: this.#variantById.get(item.entry.id)! }))
        .filter((item) => !main.some((other) => tidy(other.entry.nameVi) === tidy(item.entry.nameVi)))
      // One word says little about the cut that is wanted.
      const lead = words.length > 1 ? 4 : 8
      return [...main.slice(0, lead), ...cuts, ...main.slice(lead)].map(({ entry, via }) => ({ entry, via }))
    }
    const [none, some, every] = [own(0), own(1), own(2)]
    return every.length > 0
      ? { exact: every.slice(0, exactLimit), close: every.length < 6 ? some.slice(0, closeLimit) : [] }
      : some.length > 0
        ? { exact: some.slice(0, exactLimit), close: [] }
        : { exact: [], close: none.slice(0, closeLimit) }
  }

  /** One shelf of the list, Vietnamese dishes first. */
  browse(category: string): FoundFood[] {
    const shelf = this.#index.entries.filter((entry) => entry.category === category)
    const own = shelf.filter((entry) => !entry.id.startsWith('u'))
    return [...own, ...shelf.filter((entry) => entry.id.startsWith('u'))].map((entry) => ({ entry, via: null }))
  }

  counts(): Record<string, number> {
    const counts: Record<string, number> = {}
    for (const { category } of this.#index.entries) counts[category] = (counts[category] ?? 0) + 1
    return counts
  }
}
