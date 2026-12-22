// Photos per device per day, without a database: the relay hands each
// browser a signed cookie with the day and how many photos it has sent.
// The page cannot read the cookie and nobody can write a valid one without
// the relay's key. Clearing the browser's data starts the count again, so
// this stops everyday overuse, not someone set on getting around it; the
// count per invite code in Upstash is there for that (docs/WEB_VERCEL.md).

import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

/// Photos per device per day unless DEVICE_DAILY_LIMIT says otherwise.
export const defaultDeviceLimit = 7;

const cookieName = 'mr_scans';
const vietnamOffsetMs = 7 * 3_600_000;
const dayMs = 86_400_000;

/// The number of the day in Vietnam, which has no summer time.
const vietnamDay = (now) => Math.floor((now.getTime() + vietnamOffsetMs) / dayMs);

/// When the next day starts in Vietnam, in epoch ms.
export const nextVietnamMidnight = (now) => (vietnamDay(now) + 1) * dayMs - vietnamOffsetMs;

function sign(text, env) {
  const secret = env.ANTHROPIC_API_KEY || env.GEMINI_API_KEY || env.INVITE_CODES;
  const key = createHash('sha256').update(`mr_scans cookie:${secret}`).digest();
  return createHmac('sha256', key).update(text).digest('base64url');
}

/// How many photos the device behind [request] sent today.
function sentToday(request, env, today) {
  for (const part of (request.headers.get('cookie') ?? '').split(';')) {
    const [name, value = ''] = part.trim().split('=');
    if (name !== cookieName) continue;
    const match = /^(\d{1,6})\.(\d{1,6})\.([\w-]{43})$/.exec(value);
    if (!match) continue;
    const [, day, count, signature] = match;
    const expected = Buffer.from(sign(`${day}.${count}`, env));
    if (!timingSafeEqual(Buffer.from(signature), expected)) continue;
    if (Number(day) === today) return Number(count);
  }
  return 0;
}

/// The day's count of the device behind [request].
export function deviceCount(request, env, now) {
  const today = vietnamDay(now);
  const sent = sentToday(request, env, today);
  const set = Number.parseInt(env.DEVICE_DAILY_LIMIT ?? '', 10);
  // 0 stops all scans.
  const limit = Number.isNaN(set) ? defaultDeviceLimit : set;
  return {
    reached: sent >= limit,
    /// The Set-Cookie header that counts one more photo.
    next() {
      const text = `${today}.${sent + 1}`;
      return `${cookieName}=${text}.${sign(text, env)}; Path=/api/scan; Max-Age=${2 * dayMs / 1000}; HttpOnly; Secure; SameSite=Strict`;
    },
  };
}
