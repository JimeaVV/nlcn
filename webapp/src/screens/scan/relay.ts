import { setPreference } from '../../app/preferences'
import { readPreference } from '../../data/preferences'
import { parseScan, type ScannedFood } from '../../food'

// The one call of the app that leaves the device with the person's data: the
// photo, to our relay (web_relay/relay.js) and from there to Claude. Every
// call costs one of the day's scans, so nothing here tries again by itself.

/** The relay itself gives up on Claude at 25 s. */
export const timeoutMs = 28_000

export type ProblemKind =
  | 'invite'
  | 'daily'
  | 'minute'
  | 'refused'
  | 'busy'
  | 'timeout'
  | 'offline'
  | 'failed'

export class ScanProblem extends Error {
  constructor(
    readonly kind: ProblemKind,
    /** Epoch milliseconds: no scan before it. */
    readonly until: number | null = null,
  ) {
    super(`Scan: ${kind}`)
  }
}

export interface Pause {
  kind: 'daily' | 'minute'
  until: number
}

const day = 86_400_000
const losAngeles = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Los_Angeles',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  hourCycle: 'h23',
})
const inLosAngeles = (time: number) => {
  const parts = Object.fromEntries(losAngeles.formatToParts(time).map(({ type, value }) => [type, Number(value)]))
  return { year: parts['year']!, month: parts['month']!, day: parts['day']!, hour: parts['hour']! }
}

/** When the relay's count of the day starts again. */
export function nextLosAngelesMidnight(now: number): number {
  const { year, month, day: date } = inLosAngeles(now)
  // 7 hours behind UTC in summer, 8 in winter; the clocks change at 2, never at midnight.
  const summer = Date.UTC(year, month - 1, date + 1, 7)
  return inLosAngeles(summer).hour === 0 ? summer : summer + 3_600_000
}

/** The pause still running, also after a reload. */
export function currentPause(now = Date.now(), until = readPreference('online_quota_until_haiku')): Pause | null {
  // Longer than a day is a clock that was wrong once, not a limit.
  if (until <= now || until > now + day + 3_600_000) return null
  return { kind: until - now > 5 * 60_000 ? 'daily' : 'minute', until }
}

function pauseFor(body: unknown, now: number): Pause {
  const details = (body as { error?: { details?: unknown } } | null)?.error?.details
  const list = (Array.isArray(details) ? details : []) as {
    retryDelay?: unknown
    resumesAt?: unknown
    violations?: { quotaId?: unknown }[]
  }[]
  if (list.some((detail) => detail?.violations?.some?.((violation) => String(violation?.quotaId).includes('PerDay')))) {
    // The count per device says when it starts again; the one per code does at midnight in Los Angeles.
    const said = list.map((detail) => Number(detail?.resumesAt)).find((time) => time > now && time <= now + day)
    return { kind: 'daily', until: said ?? nextLosAngelesMidnight(now) }
  }
  const seconds = list.map((detail) => /^(\d+(?:\.\d+)?)s$/.exec(String(detail?.retryDelay))?.[1]).find(Boolean)
  return { kind: 'minute', until: now + (seconds ? Math.min(Number(seconds), 3600) * 1000 : 60_000) }
}

const kinds: Record<number, ProblemKind> = { 401: 'invite', 403: 'invite', 422: 'refused', 503: 'busy', 529: 'busy', 504: 'timeout' }

interface Ask {
  /** Base64 of a JPEG, without "data:". */
  image: string
  code?: string
  /** The person stopped waiting; the call then throws an AbortError. */
  signal: AbortSignal
}

/** Asks once what is in the photo; throws a ScanProblem when there is no answer. */
export async function askRelay({ image, signal, code = readPreference('online_invite_code') }: Ask): Promise<ScannedFood[]> {
  signal.throwIfAborted()
  const pause = currentPause()
  if (pause) throw new ScanProblem(pause.kind, pause.until)
  // A header only takes plain characters; no code of ours has others.
  if (!/^[\x20-\x7e]+$/.test(code.trim())) throw new ScanProblem('invite')
  if (navigator.onLine === false) throw new ScanProblem('offline')

  const stop = new AbortController()
  const cancel = () => stop.abort()
  signal.addEventListener('abort', cancel)
  let late = false
  const timer = setTimeout(() => {
    late = true
    stop.abort()
  }, timeoutMs)
  let status: number
  let body: unknown
  try {
    const response = await fetch('/api/scan', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-invite-code': code.trim() },
      body: JSON.stringify({ v: 2, model: 'haiku', image }),
      cache: 'no-store',
      signal: stop.signal,
    })
    status = response.status
    const text = await response.text()
    try {
      body = JSON.parse(text)
    } catch {
      body = null
    }
  } catch {
    signal.throwIfAborted()
    throw new ScanProblem(late ? 'timeout' : 'offline')
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', cancel)
  }

  if (status === 429) {
    const { kind, until } = pauseFor(body, Date.now())
    setPreference('online_quota_until_haiku', Math.round(until))
    throw new ScanProblem(kind, until)
  }
  if (status !== 200) throw new ScanProblem(kinds[status] ?? 'failed')
  try {
    return parseScan(body)
  } catch {
    throw new ScanProblem('failed')
  }
}

/** The consent text people agree to; a new text needs a new number (SPEC 8.9). */
export const consentVersion = 2

/**
 * on: a photo may be sent. off: switched off by the person. setup: the code or
 * the consent is still missing.
 */
export type AiState = 'on' | 'off' | 'setup'
export const aiState = (code: string, consent: number, enabled: boolean): AiState =>
  code.trim() === '' || consent < consentVersion ? 'setup' : enabled ? 'on' : 'off'

export const readAiState = () =>
  aiState(readPreference('online_invite_code'), readPreference('online_consent'), readPreference('online_recognition'))
