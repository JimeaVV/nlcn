import type { FoodIndex, Hit } from './foodIndex'
import type { FoodEntry, FoodKind } from './foods'
import { hasAccents, stripAccents, tidy } from './text'

/** What the scan says about one food in the photo (scan answer v2). */
export interface ScannedName {
  nameVi: string
  nameEn: string
  /** Other words to look the food up by, in either language. */
  terms: string[]
  kind: FoodKind
}

/**
 * How far to trust a match. `sure` may be filled in for the user to change;
 * `check` must be confirmed; `none` means the list does not have the food:
 * show the alternatives and manual entry, never a number.
 */
export type Confidence = 'sure' | 'check' | 'none'

export interface FoodMatch {
  /** Null exactly when the confidence is `none`. */
  best: FoodEntry | null
  confidence: Confidence
  /** Other foods worth offering, best first, without [best]. */
  alternatives: FoodEntry[]
}

/**
 * What the model answered when it was shown the photo and the foods we have
 * (second step of the scan): an id, `none` when no food fits, or null when
 * it was not asked.
 */
export type Grounding = string | 'none' | null

export const thresholds = { sure: 0.9, sureOne: 0.98, other: 0.45, check: 0.6, lead: 0.03, clear: 0.12 }

export interface Candidate extends Hit {
  vi: number
  en: number
}

const poured = (entry: FoodEntry) => entry.kind === 'drink' || entry.category === 'soup'

/** Every food worth considering for an item, scored on all of its names. */
export function candidates(index: FoodIndex, item: ScannedName, limit = 12): Candidate[] {
  const all = new Map<string, Candidate>()
  const collect = (text: string, side: 'vi' | 'en' | null, trust: number) => {
    for (const hit of index.lookup(text, 40)) {
      const old = all.get(hit.entry.id)
      const next = old ?? { entry: hit.entry, score: 0, near: hit.near, vi: 0, en: 0 }
      const score = hit.score * trust
      if (side) next[side] = Math.max(next[side], score)
      if (score > next.score) {
        next.score = score
        next.near = hit.near
      }
      all.set(hit.entry.id, next)
    }
  }
  // "Banh da lon" next to the term "bánh da lợn": read it with the accents.
  const plain = tidy(item.nameVi)
  const accented = item.terms.find((term) => hasAccents(term) && stripAccents(tidy(term)) === plain)
  collect(accented ?? item.nameVi, 'vi', 1)
  collect(item.nameEn, 'en', 1)
  for (const term of item.terms) collect(term, null, 0.93)
  for (const candidate of all.values()) {
    const { entry, vi, en, score } = candidate
    // Both languages pointing at one food is the best evidence there is.
    const both = Math.min(vi, en)
    let value = 0.72 * score + 0.18 * Math.max(vi, en) + 0.1 * both
    if ((item.kind === 'drink') !== (entry.kind === 'drink') && !poured(entry)) value *= 0.8
    if (/\b(raw|dry)\b/i.test(entry.nameEn) && !/\b(raw|dry|dried)\b|sống|khô/i.test(`${item.nameEn} ${item.nameVi}`)) value *= 0.93
    candidate.score = value
  }
  return [...all.values()].sort((a, b) => b.score - a.score).slice(0, limit)
}

const unique = (entries: FoodEntry[]) => [...new Map(entries.map((entry) => [entry.id, entry])).values()]

export function match(index: FoodIndex, item: ScannedName, grounding: Grounding = null): FoodMatch {
  const found = candidates(index, item)
  const entries = found.map((candidate) => candidate.entry)
  const others = (best: FoodEntry | null) => unique(entries).filter((entry) => entry.id !== best?.id).slice(0, 5)
  const top = found[0]

  const chosen = grounding && grounding !== 'none' ? index.byId.get(grounding) : undefined
  if (chosen) {
    const own = found.find((candidate) => candidate.entry.id === chosen.id)
    const agrees = own !== undefined && own === top && !own.near && own.score >= thresholds.check
    return { best: chosen, confidence: agrees ? 'sure' : 'check', alternatives: others(chosen) }
  }
  if (grounding === 'none') return { best: null, confidence: 'none', alternatives: others(null) }

  if (!top || top.score < thresholds.check) return { best: null, confidence: 'none', alternatives: others(null) }
  return { best: top.entry, confidence: isSure(top, found[1]) ? 'sure' : 'check', alternatives: others(top.entry) }
}

function isSure(top: Candidate, second: Candidate | undefined): boolean {
  if (top.near) return false
  const { vi, en } = top
  const lead = top.score - (second?.score ?? 0)
  // The Vietnamese name itself, and nothing else comes close to it.
  if (vi >= thresholds.sureOne && lead >= thresholds.clear) return true
  const agree = Math.min(vi, en) >= thresholds.sure
  const oneExact = Math.max(vi, en) >= thresholds.sureOne && Math.min(vi, en) >= thresholds.other
  if (!agree && !oneExact) return false
  return agree || lead >= thresholds.lead
}
