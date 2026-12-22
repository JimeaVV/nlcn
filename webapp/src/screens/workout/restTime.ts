import { isRecord } from './local'

export interface Rest {
  exercise: string
  /** Epoch milliseconds: right after a locked phone, a reload or another screen. */
  endsAt: number
  /** The whole rest in seconds, for the line that runs out. */
  seconds: number
  /** The end has been announced. */
  rang: boolean
}

export const usualRest = 90
export const longestRest = 600
/** After this long the rest is a thing of the past. */
const forgotten = 10 * 60_000

export function readRest(stored: unknown, now: number): Rest | null {
  if (!isRecord(stored)) return null
  const { exercise, endsAt, seconds, rang } = stored
  if (typeof exercise !== 'string' || typeof endsAt !== 'number' || typeof seconds !== 'number') return null
  if (now - endsAt > forgotten || endsAt - now > longestRest * 1000) return null
  return { exercise, endsAt, seconds, rang: rang === true }
}

/** Whole seconds left; 0 when it is over. */
export const secondsLeft = (rest: Rest, now: number) => Math.max(0, Math.ceil((rest.endsAt - now) / 1000))

/** Fifteen seconds more or less, from now on when the rest is already over. */
export function shifted(rest: Rest, by: number, now: number): Rest {
  const left = Math.min(longestRest, Math.max(0, secondsLeft(rest, now) + by))
  return { ...rest, endsAt: now + left * 1000, seconds: Math.max(left, rest.rang ? left : rest.seconds + Math.min(by, 0)), rang: false }
}

export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
