import type { FoodEntry } from './foods'
import { hasAccents, plainReadings, stripAccents, tidy, type Word, wordsOf } from './text'

/** One name of a food, cut into words. */
interface Term {
  entry: number
  words: Word[]
  accents: boolean
  /** 1 for the food's own names, a little less for the other ones. */
  trust: number
  near: boolean
}

export interface Hit {
  entry: FoodEntry
  /** 0 to 1: 1 is the same name, word for word. */
  score: number
  /** The best name was one of the `near` ones. */
  near: boolean
}

/** Folded "l" and "n" swaps, one missing letter and the like. */
function almostSame(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1 || a[0] !== b[0]) return false
  let i = 0
  let j = 0
  let edits = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++
      j++
    } else {
      if (++edits > 1) return false
      if (a.length > b.length) i++
      else if (b.length > a.length) j++
      else if (a[i] === b[j + 1] && a[i + 1] === b[j]) {
        i += 2
        j += 2
      } else {
        i++
        j++
      }
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1
}

/** The foods with an index from words to names, built once per page. */
export class FoodIndex {
  readonly entries: readonly FoodEntry[]
  readonly byId: ReadonlyMap<string, FoodEntry>
  private readonly terms: Term[] = []
  /** Folded word -> names holding it. */
  private readonly postings = new Map<string, number[]>()
  /** Folded words in order, for prefixes. */
  private readonly vocabulary: string[]
  private readonly rarity = new Map<string, number>()

  constructor(entries: readonly FoodEntry[]) {
    this.entries = entries
    this.byId = new Map(entries.map((entry) => [entry.id, entry]))
    const holders = new Map<string, number>()
    entries.forEach((entry, position) => {
      const seen = new Set<string>()
      const add = (text: string, trust: number, near: boolean, accents = hasAccents(text)) => {
        const words = wordsOf(text)
        if (words.length === 0) return
        const term = this.terms.push({ entry: position, words, accents, trust, near }) - 1
        for (const plain of new Set(words.map((word) => word.plain))) {
          const list = this.postings.get(plain)
          if (list) list.push(term)
          else this.postings.set(plain, [term])
          seen.add(plain)
        }
      }
      // "Đậu hũ chiên / sốt cà" is two names.
      // A Vietnamese name without accents has none: "me" is never "mè".
      for (const part of entry.nameVi.split(' / ')) add(part, 1, false, true)
      for (const part of entry.nameEn.split(' / ')) add(part, 1, false)
      for (const alias of entry.aliases) add(alias, 0.99, false)
      for (const name of entry.near) add(name, 0.98, true)
      for (const plain of seen) holders.set(plain, (holders.get(plain) ?? 0) + 1)
    })
    const most = Math.log(1 + entries.length)
    for (const [plain, count] of holders) this.rarity.set(plain, 0.35 + 0.65 * (Math.log(entries.length / count) / most))
    this.vocabulary = [...this.postings.keys()].sort()
  }

  private weight(word: Word): number {
    return word.weight * (this.rarity.get(word.plain) ?? 1)
  }

  /** Known words that [plain] may stand for, with how sure that is. */
  private readings(plain: string, prefix: boolean, accents: boolean): Map<string, number> {
    const found = new Map<string, number>()
    if (this.postings.has(plain)) found.set(plain, 1)
    const other = accents ? undefined : plainReadings.get(plain)
    if (other && this.postings.has(other)) found.set(other, 0.95)
    if (prefix && plain.length > 0) {
      let low = 0
      let high = this.vocabulary.length
      while (low < high) {
        const middle = (low + high) >> 1
        if (this.vocabulary[middle]! < plain) low = middle + 1
        else high = middle
      }
      for (let i = low; i < this.vocabulary.length && this.vocabulary[i]!.startsWith(plain); i++) {
        const word = this.vocabulary[i]!
        if (!found.has(word)) found.set(word, 0.75 + (0.2 * plain.length) / word.length)
      }
    }
    if (found.size === 0 && plain.length >= 4) {
      for (const word of this.vocabulary) if (almostSame(plain, word)) found.set(word, 0.8)
    }
    return found
  }

  /**
   * Foods whose names share words with [text], best first. [typing] lets the
   * last word be unfinished and does not mind a food's name being longer.
   */
  lookup(text: string, limit: number, typing = false): Hit[] {
    const words = wordsOf(text)
    if (words.length === 0) return []
    const accents = hasAccents(text)
    const readings = words.map((word, i) => this.readings(word.plain, typing && i === words.length - 1, accents))
    const shared = new Map<number, number>()
    words.forEach((word, i) => {
      const reached = new Map<number, number>()
      for (const [plain, likeness] of readings[i]!) {
        for (const term of this.postings.get(plain)!) reached.set(term, Math.max(reached.get(term) ?? 0, likeness))
      }
      const weight = this.weight(word)
      for (const [term, likeness] of reached) shared.set(term, (shared.get(term) ?? 0) + likeness * weight)
    })
    const total = words.reduce((sum, word) => sum + this.weight(word), 0)
    const best = new Map<number, { score: number; near: boolean }>()
    for (const [number, upper] of shared) {
      // The accents can only lower the score, so weak names stop here.
      if (upper < 0.34 * total) continue
      const term = this.terms[number]!
      const score = this.compare(words, readings, accents, term, total, typing)
      const old = best.get(term.entry)
      if (!old || score > old.score) best.set(term.entry, { score, near: term.near })
    }
    return [...best]
      .sort((a, b) => b[1].score - a[1].score || a[0] - b[0])
      .slice(0, limit)
      .map(([position, { score, near }]) => ({ entry: this.entries[position]!, score, near }))
  }

  private compare(
    words: Word[],
    readings: Map<string, number>[],
    accents: boolean,
    term: Term,
    total: number,
    typing: boolean,
  ): number {
    const used = new Set<number>()
    let common = 0
    let inOrder = true
    let last = -1
    words.forEach((word, i) => {
      let likeness = 0
      let position = -1
      term.words.forEach((other, j) => {
        if (used.has(j)) return
        let value = readings[i]!.get(other.plain) ?? 0
        // "cá" is not "cà": accents count when both sides have them.
        if (value === 1 && word.exact !== other.exact && accents && term.accents) value = 0.35
        if (value > likeness) {
          likeness = value
          position = j
        }
      })
      if (position < 0) return
      used.add(position)
      if (position < last) inOrder = false
      last = position
      common += likeness * this.weight(word)
    })
    let size = 0
    for (const word of term.words) size += this.weight(word)
    // While typing, a longer name is not a worse one, only a later one.
    const covered = typing ? common / (0.9 * total + 0.1 * Math.max(size, total)) : (2 * common) / (total + size)
    return Math.min(1, covered) * term.trust * (inOrder ? 1 : 0.97)
  }

  /**
   * What the search box shows: every word must be found (in either language,
   * with or without accents), the last one may be unfinished.
   */
  search(text: string, limit = 30): FoodEntry[] {
    const query = tidy(text)
    if (query === '') return []
    const starts = stripAccents(query)
    const hits = this.lookup(text, limit * 4, true).filter((hit) => hit.score >= 0.6)
    const rank = (hit: Hit) =>
      hit.score +
      (stripAccents(tidy(hit.entry.nameVi)).startsWith(starts) ? 0.12 : 0) +
      (hit.entry.id.startsWith('u') ? 0 : 0.04) -
      (/\b(raw|dry)\b/i.test(hit.entry.nameEn) ? 0.05 : 0)
    return hits
      .map((hit) => ({ hit, value: rank(hit) }))
      .sort((a, b) => b.value - a.value)
      .slice(0, limit)
      .map(({ hit }) => hit.entry)
  }
}
