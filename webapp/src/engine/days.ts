/** A calendar day in local time, "2026-12-22": the key every table uses. */
export type DayKey = string

const pad = (value: number, width = 2) => String(value).padStart(width, '0')

export const dayKey = (date: Date): DayKey =>
  `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

/** Days since 1970-01-01, for differences free of time zones. */
export function dayNumber(day: DayKey): number {
  const [year, month, date] = day.split('-').map(Number)
  return Date.UTC(year!, month! - 1, date!) / 86_400_000
}

export const dayFromNumber = (value: number): DayKey => new Date(value * 86_400_000).toISOString().slice(0, 10)

export const addDays = (day: DayKey, days: number): DayKey => dayFromNumber(dayNumber(day) + days)

/** Local midnight, for formatting. */
export function dayToDate(day: DayKey): Date {
  const [year, month, date] = day.split('-').map(Number)
  return new Date(year!, month! - 1, date!)
}

/** Whether the text is a real calendar day, so 2026-02-30 is not. */
export const isDayKey = (text: unknown): text is DayKey =>
  typeof text === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(text) && dayFromNumber(dayNumber(text)) === text
