import { beforeEach, expect, test, vi } from 'vitest'

vi.hoisted(() => {
  const kept = new Map<string, string>()
  Object.assign(globalThis, {
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    localStorage: {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => kept.set(key, value),
      clear: () => kept.clear(),
    },
    document: { documentElement: { dataset: {} }, querySelector: () => null },
  })
})

// @ts-expect-error The relay is plain JavaScript.
import { handleScan } from '../../web_relay/relay.js'
import { readPreference, writePreference } from '../src/data/preferences'
import { fitWithin, visiblePart } from '../src/screens/scan/photo'
import { aiState, askRelay, currentPause, nextLosAngelesMidnight, ScanProblem, timeoutMs } from '../src/screens/scan/relay'
import { whyNoCamera } from '../src/screens/scan/useCamera'

const code = 'made-up-code'
const answer = (status: number, body: unknown) =>
  vi.fn(async (_url: string, _init: RequestInit) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }))
const ask = (signal = new AbortController().signal) => askRelay({ image: '/9j/AAAA', code, signal })
const problem = (call: Promise<unknown>) => call.then(() => null, (error: unknown) => error as ScanProblem)
const daily = { error: { code: 429, details: [{ violations: [{ quotaId: 'RelayScansPerDay' }] }] } }

beforeEach(() => {
  localStorage.clear()
  vi.useRealTimers()
  vi.stubGlobal('navigator', { onLine: true })
})

test('one request, as the relay reads it', async () => {
  const item = { name_vi: 'Cacao sữa', name_en: 'Cocoa', terms: [], kind: 'drink', amount: 250, unit: 'ml', confidence: 'high' }
  const fetch = answer(200, { v: 2, model: 'haiku', items: [item] })
  vi.stubGlobal('fetch', fetch)
  expect(await ask()).toMatchObject([{ nameVi: 'Cacao sữa', ml: 250 }])
  expect(fetch).toHaveBeenCalledTimes(1)
  const [url, init] = fetch.mock.calls[0]!
  expect(url).toBe('/api/scan')
  expect(JSON.parse(init.body as string)).toEqual({ v: 2, model: 'haiku', image: '/9j/AAAA' })

  // The relay itself takes this request: it gets as far as its own missing key.
  const deps = { env: { INVITE_CODES: code }, spec: { models: { haiku: { id: 'x', provider: 'anthropic' } } }, now: () => new Date() }
  const response: Response = await handleScan(new Request('https://x.test/api/scan', init), deps as never)
  expect(await response.json()).toMatchObject({ error: { code: 500, message: expect.stringContaining('Claude key') } })
})

test('every failure has its kind and is not tried again', async () => {
  const cases: [number, unknown, string][] = [
    [401, {}, 'invite'],
    [403, {}, 'invite'],
    [422, {}, 'refused'],
    [503, {}, 'busy'],
    [529, {}, 'busy'],
    [504, '<html>', 'timeout'],
    [400, {}, 'failed'],
    [404, 'Not found', 'failed'],
    [413, {}, 'failed'],
    [500, {}, 'failed'],
    [502, 'x', 'failed'],
    [200, '<!doctype html>', 'failed'],
    [200, { model: 'haiku', text: '{}' }, 'failed'],
  ]
  for (const [status, body, kind] of cases) {
    const fetch = answer(status, body)
    vi.stubGlobal('fetch', fetch)
    expect((await problem(ask()))?.kind, String(status)).toBe(kind)
    expect(fetch).toHaveBeenCalledTimes(1)
  }
  expect(readPreference('online_quota_until_haiku')).toBe(0)
})

test('offline, a dropped connection and a code no header can carry', async () => {
  const fetch = vi.fn(async () => {
    throw new TypeError('Failed to fetch')
  })
  vi.stubGlobal('fetch', fetch)
  expect((await problem(ask()))?.kind).toBe('offline')
  expect((await problem(askRelay({ image: 'x', code: 'mã mời', signal: new AbortController().signal })))?.kind).toBe('invite')
  vi.stubGlobal('navigator', { onLine: false })
  expect((await problem(ask()))?.kind).toBe('offline')
  expect(fetch).toHaveBeenCalledTimes(1)
})

const hanging = () =>
  vi.fn((_url: string, { signal }: RequestInit) => new Promise((_, reject) => signal!.addEventListener('abort', () => reject(signal!.reason))))

test('gives up after 28 s', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', hanging())
  const failure = problem(ask())
  await vi.advanceTimersByTimeAsync(timeoutMs - 1)
  let done = false
  void failure.then(() => (done = true))
  await Promise.resolve()
  expect(done).toBe(false)
  await vi.advanceTimersByTimeAsync(1)
  expect((await failure)?.kind).toBe('timeout')
})

test('stopping is not a problem of the scan', async () => {
  vi.stubGlobal('fetch', hanging())
  const stop = new AbortController()
  const failure = problem(ask(stop.signal))
  stop.abort()
  expect(await failure).toMatchObject({ name: 'AbortError' })
})

test('the daily limit pauses until midnight in Los Angeles, also after a reload', async () => {
  vi.useFakeTimers({ now: Date.parse('2026-12-22T10:00:00Z') })
  const fetch = answer(429, daily)
  vi.stubGlobal('fetch', fetch)
  const until = Date.parse('2026-12-23T08:00:00Z')
  expect(await problem(ask())).toMatchObject({ kind: 'daily', until })
  // What a reload finds is only what is stored.
  expect(localStorage.getItem('flutter.online_quota_until_haiku')).toBe(String(until))
  expect(currentPause()).toEqual({ kind: 'daily', until })
  expect(await problem(ask())).toMatchObject({ kind: 'daily', until })
  expect(fetch).toHaveBeenCalledTimes(1)
  vi.setSystemTime(until)
  expect(currentPause()).toBeNull()
})

test('the limit per device pauses until the time the relay says', async () => {
  const now = Date.parse('2026-12-22T10:00:00Z')
  const refusal = (resumesAt: unknown) => ({
    error: { code: 429, details: [{ violations: [{ quotaId: 'RelayScansPerDayPerDevice' }], resumesAt }] },
  })
  vi.useFakeTimers({ now })
  const midnight = Date.parse('2026-12-22T17:00:00Z')
  vi.stubGlobal('fetch', answer(429, refusal(midnight)))
  expect(await problem(ask())).toMatchObject({ kind: 'daily', until: midnight })
  expect(currentPause(midnight - 3_600_000)?.kind).toBe('daily')
  expect(currentPause(midnight)).toBeNull()
  // A time that makes no sense falls back to the usual one.
  for (const wrong of [now - 1, now + 9 * 86_400_000, 'soon', null]) {
    localStorage.clear()
    vi.stubGlobal('fetch', answer(429, refusal(wrong)))
    expect(await problem(ask())).toMatchObject({ until: Date.parse('2026-12-23T08:00:00Z') })
  }
})

test('the rate limit pauses for a minute, or as long as the answer says', async () => {
  const now = Date.parse('2026-12-22T10:00:00Z')
  vi.useFakeTimers({ now })
  vi.stubGlobal('fetch', answer(429, { error: { code: 429, message: 'Claude rate limit reached.' } }))
  expect(await problem(ask())).toMatchObject({ kind: 'minute', until: now + 60_000 })
  expect(currentPause(now + 59_000)?.kind).toBe('minute')
  expect(currentPause(now + 60_000)).toBeNull()
  localStorage.clear()
  vi.stubGlobal('fetch', answer(429, { error: { details: [{ retryDelay: '12.5s' }] } }))
  expect(await problem(ask())).toMatchObject({ kind: 'minute', until: now + 12_500 })
  // A clock that was years ahead once must not block scans for ever.
  writePreference('online_quota_until_haiku', now + 3 * 86_400_000)
  expect(currentPause(now)).toBeNull()
})

test('midnight in Los Angeles around both clock changes', () => {
  const next = (time: string) => new Date(nextLosAngelesMidnight(Date.parse(time))).toISOString()
  expect(next('2026-07-01T06:59:59Z')).toBe('2026-07-01T07:00:00.000Z')
  expect(next('2026-07-01T07:00:00Z')).toBe('2026-07-02T07:00:00.000Z')
  // Summer time starts on 8 March 2026 at 2:00 and ends on 1 November.
  expect(next('2026-03-08T07:59:00Z')).toBe('2026-03-08T08:00:00.000Z')
  expect(next('2026-03-08T08:00:00Z')).toBe('2026-03-09T07:00:00.000Z')
  expect(next('2026-11-01T06:59:00Z')).toBe('2026-11-01T07:00:00.000Z')
  expect(next('2026-11-01T07:00:00Z')).toBe('2026-11-02T08:00:00.000Z')
  expect(next('2026-12-31T20:00:00Z')).toBe('2027-01-01T08:00:00.000Z')
})

test('a photo is sent only with a code, the consent and the switch', () => {
  expect(aiState('', 2, true)).toBe('setup')
  expect(aiState(' ', 2, true)).toBe('setup')
  expect(aiState(code, 1, true)).toBe('setup')
  expect(aiState(code, 2, false)).toBe('off')
  expect(aiState(code, 2, true)).toBe('on')
})

test('size and part of a photo', () => {
  expect(fitWithin(4000, 3000)).toEqual({ width: 1024, height: 768 })
  expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 })
  expect(visiblePart(1080, 1920, 360, 480)).toEqual({ x: 0, y: 240, width: 1080, height: 1440 })
  expect(visiblePart(1920, 1080, 500, 500)).toEqual({ x: 420, y: 0, width: 1080, height: 1080 })
})

test('why the camera does not open', () => {
  const named = (name: string) => whyNoCamera(new DOMException('', name))
  expect(['NotAllowedError', 'NotFoundError', 'OverconstrainedError', 'NotReadableError'].map(named)).toEqual(['denied', 'none', 'none', 'busy'])
})
