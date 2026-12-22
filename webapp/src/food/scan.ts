import type { VnFoodData } from '../engine/vnFood'
import type { FoodIndex } from './foodIndex'
import { type Confidence, type FoodMatch, type Grounding, match, type ScannedName } from './match'
import { amountInGrams, dishParts, type FoodPart, type ScannedPart } from './portion'

/** One food of a v2 scan answer (web_relay/scan_v2.js), checked. */
export interface ScannedFood extends ScannedName {
  prep: string
  /** What is visible in a mixed dish; empty for a single food. */
  parts: ScannedPart[]
  grams: number | null
  ml: number | null
  iced: boolean
  /** What the amount was judged by, in Vietnamese. */
  cue: string
  confidence: 'high' | 'medium' | 'low'
  /** The relay's second look at the photo with our food list. */
  choice: Grounding
}

export interface ResolvedFood extends FoodMatch {
  scanned: ScannedFood
  /** Grams of [best] to log; null when nothing matched or no amount is known. */
  grams: number | null
  /** For a dish of vn_food: its components with grams, as the diary logs them. */
  parts: FoodPart[]
}

const text = (value: unknown) => (typeof value === 'string' ? value : '')
const amount = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null)
const objects = (value: unknown) =>
  Array.isArray(value) ? value.filter((item): item is Record<string, unknown> => item !== null && typeof item === 'object') : []

/** Reads the relay's answer; throws when it is not a v2 answer. */
export function parseScan(answer: unknown): ScannedFood[] {
  const body = answer as { v?: unknown; items?: unknown } | null
  if (body?.v !== 2 || !Array.isArray(body.items)) throw new Error('Not a v2 scan answer')
  return objects(body.items).map((item) => ({
    nameVi: text(item['name_vi']) || text(item['name_en']),
    nameEn: text(item['name_en']),
    terms: Array.isArray(item['terms']) ? item['terms'].filter((term): term is string => typeof term === 'string') : [],
    kind: item['kind'] === 'drink' ? 'drink' : 'food',
    prep: text(item['prep']),
    parts: objects(item['parts']).map((part) => ({
      nameVi: text(part['name_vi']),
      nameEn: text(part['name_en']),
      grams: amount(part['grams']),
    })),
    grams: item['unit'] === 'ml' ? null : amount(item['amount']),
    ml: item['unit'] === 'ml' ? amount(item['amount']) : null,
    iced: item['iced'] === true,
    cue: text(item['cue']),
    confidence: item['confidence'] === 'high' || item['confidence'] === 'medium' ? item['confidence'] : 'low',
    choice: typeof item['choice'] === 'string' ? item['choice'] : null,
  }))
}

/**
 * Finds the food of each scanned item. A name the model itself was unsure of
 * is never `sure`: the user confirms it.
 */
export function resolveScan(index: FoodIndex, vn: VnFoodData, scanned: ScannedFood[]): ResolvedFood[] {
  return scanned.map((item) => {
    const found = match(index, item, item.choice)
    const confidence: Confidence = found.confidence === 'sure' && item.confidence === 'low' ? 'check' : found.confidence
    const grams = found.best && amountInGrams(found.best, item)
    const dish = found.best?.dish ? vn.dishByCode.get(found.best.dish) : undefined
    return {
      ...found,
      confidence,
      scanned: item,
      grams,
      parts: dish ? dishParts(dish, vn, item.parts, grams) : [],
    }
  })
}
