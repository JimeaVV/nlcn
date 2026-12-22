// The relay (web_relay/relay.js) looks at the code before it looks at the
// request. A request without a photo is therefore a free check: 401 for a
// wrong code, 400 for a good one, before any scan is counted or any model asked.

export type CodeCheck = 'accepted' | 'refused' | 'unknown'

/** Codes travel in a header, which takes only these characters. */
const sendable = /^[\x20-\x7e]+$/

export async function checkInviteCode(code: string, ask: typeof fetch = fetch): Promise<CodeCheck> {
  if (!sendable.test(code)) return 'refused'
  try {
    const response = await ask('/api/scan', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-invite-code': code },
      body: '{}',
      signal: AbortSignal.timeout(6000),
    })
    // Only the relay's own answers count, not those of a host without it.
    const { error } = (await response.json()) as { error?: { code?: unknown } }
    if (error?.code !== response.status) return 'unknown'
    return response.status === 401 ? 'refused' : response.status === 400 ? 'accepted' : 'unknown'
  } catch {
    return 'unknown'
  }
}

/** Enough to tell two codes apart; nothing of a code too short to hide the rest. */
export const codeEnding = (code: string) => (code.length > 4 ? code.slice(-2) : '')
