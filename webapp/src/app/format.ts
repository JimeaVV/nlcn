import { type DayKey, dayToDate } from '../engine/days'
import type { Language } from '../engine/vnFood'
import { stripAccents } from '../food/text'
import { currentLanguage } from './preferences'

export const nbsp = '\u00a0'
const locales: Record<Language, string> = { vi: 'vi-VN', en: 'en-US' }
const whole = { vi: new Intl.NumberFormat(locales.vi), en: new Intl.NumberFormat(locales.en) }

/**
 * Fixed decimals, "1.800,5" or "1,800.5", with the rounding of Dart's intl
 * (the fraction alone, half away from zero), so that the same diary shows the
 * same numbers on Android and here.
 */
export function formatNumber(value: number, decimals = 0, language = currentLanguage()): string {
  if (!Number.isFinite(value)) return '–'
  const size = Math.abs(value)
  const power = 10 ** decimals
  let integer = Math.trunc(size)
  let fraction = Math.round((size - integer) * power)
  if (fraction >= power) {
    integer += 1
    fraction -= power
  }
  const sign = value < 0 || Object.is(value, -0) ? '-' : ''
  const digits = decimals > 0 ? (language === 'vi' ? ',' : '.') + String(fraction).padStart(decimals, '0') : ''
  return sign + whole[language].format(integer) + digits
}

/** No decimals for a whole number, else one. */
export const formatMeasurement = (value: number, language = currentLanguage()) =>
  formatNumber(value, Number.isInteger(value) ? 0 : 1, language)

export const formatSigned = (value: number, decimals = 0, language = currentLanguage()) =>
  (value > 0 ? '+' : '') + formatNumber(value, decimals, language)

/** "480 kcal" that never breaks before the unit. */
export const withUnit = (number: string, unit: string) => number + nbsp + unit
export const kcal = (value: number) => withUnit(formatNumber(value), 'kcal')
export const grams = (value: number, decimals = 0) => withUnit(formatNumber(value, decimals), 'g')
/** Loads go in steps of 1.25 kg, so 63.75 keeps both decimals. */
export const kg = (value: number) => {
  const hundredths = Math.round(value * 100)
  return withUnit(formatNumber(value, hundredths % 100 === 0 ? 0 : hundredths % 10 === 0 ? 1 : 2), 'kg')
}

const two = (value: number) => String(value).padStart(2, '0')
/** dd/mm/yyyy in both languages. */
export const formatDay = (day: DayKey) => `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`
export const formatShortDay = (day: DayKey) => `${day.slice(8, 10)}/${day.slice(5, 7)}`
export function formatTimestamp(text: string): string {
  const date = new Date(text)
  return `${two(date.getDate())}/${two(date.getMonth() + 1)}/${date.getFullYear()} ${two(date.getHours())}:${two(date.getMinutes())}`
}
export function formatWeekday(day: DayKey, language = currentLanguage()): string {
  const name = new Intl.DateTimeFormat(locales[language], { weekday: 'long' }).format(dayToDate(day))
  return name.charAt(0).toUpperCase() + name.slice(1)
}

/**
 * "1,5" and "1.5" are both 1.5, but "1.200" and "1,200" are 1200: the app
 * prints thousands that way and no field needs three decimals. Null for
 * anything that is not a number.
 */
export function parseDecimal(text: string): number | null {
  const typed = text.trim()
  const plain = /^[1-9]\d{0,2}([.,])\d{3}(\1\d{3})*$/.test(typed) ? typed.replace(/[.,]/g, '') : typed.replaceAll(',', '.')
  return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(plain) ? Number(plain) : null
}

/** What a number field is filled with: no grouping, so it reads back the same. */
export const inputNumber = (value: number, language = currentLanguage()) => {
  const text = String(Math.round(value * 100) / 100)
  return language === 'vi' ? text.replace('.', ',') : text
}

export const foldForSearch = (text: string) => stripAccents(text).toLowerCase()

/** Every word of the query is somewhere in the text; an empty query matches nothing. */
export function matchesSearch(query: string, ...fields: string[]): boolean {
  const words = foldForSearch(query).split(/\s+/).filter(Boolean)
  const text = foldForSearch(fields.join(' '))
  return words.length > 0 && words.every((word) => text.includes(word))
}
