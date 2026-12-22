// The relay behind the web build's scans (docs/WEB_VERCEL.md). The browser
// sends a photo, the kind of model and an invite code; the relay checks the
// code and the day's count, builds the same request the Android app builds
// (lib/services/online_recognizer.dart), adds the group's key, and answers
// only the foods: class, name and grams. Nutrition still comes from the
// app's CSVs.

import { createHash, timingSafeEqual } from 'node:crypto';

import { deviceCount, nextVietnamMidnight } from './device_limit.js';
import { scanV2 } from './scan_v2.js';

export const geminiEndpoint =
  'https://generativelanguage.googleapis.com/v1beta/interactions';

/// Beta header for Claude's `fallbacks: "default"`; the same as the app's.
export const claudeFallbackBeta = 'server-side-fallback-2026-07-01';

/// Room for Claude's thinking plus the short JSON answer.
export const claudeMaxTokens = 4096;

/// The models the relay asks unless ALLOWED_MODELS says otherwise; the app's
/// `relayModels` offers the same ones.
export const defaultAllowedModels = ['haiku'];

/// Scans per invite code per day unless DAILY_LIMIT says otherwise.
export const defaultDailyLimit = 30;

/// The largest photo taken. The app sends a JPEG of at most 1024 px, a few
/// hundred kB; Vercel refuses bodies over 4.5 MB anyway.
export const maxPhotoBytes = 3 * 1024 * 1024;

/// How long the relay waits for a model before answering 504.
export const modelTimeoutMs = 25_000;

/// The prompt, schemas and models, built from assets/models exactly as
/// OnlineSpec.parse builds them in the app.
export function loadSpec(specJson, classesTxt) {
  const spec = JSON.parse(specJson);
  const classes = classesTxt
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const otherId = spec.other.id;
  const described = spec.classes;
  const missing = classes.filter((code) => !(code in described));
  const extra = Object.keys(described).filter((code) => !classes.includes(code));
  if (missing.length > 0 || extra.length > 0) {
    throw new Error(
      `online_classes.json does not match the detector classes: missing ` +
        `${missing.join(', ')}; extra ${extra.join(', ')}`,
    );
  }
  const prompt = [
    ...spec.instructions.map((line) => line.replaceAll('{other}', otherId)),
    ...classes.map(
      (code) => `- ${code}: ${described[code].vi} / ${described[code].en}`,
    ),
    `- ${otherId}: ${spec.other.vi} / ${spec.other.en}`,
  ].join('\n');
  const schema = {
    type: 'object',
    properties: {
      foods: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            class: { type: 'string', enum: [...classes, otherId] },
            name: {
              type: 'string',
              description: 'what the food is, in a few words',
            },
            grams: { type: 'number' },
          },
          required: ['class', 'name', 'grams'],
        },
      },
    },
    required: ['foods'],
  };
  return {
    models: spec.models,
    prompt,
    schema,
    claudeSchema: closeObjects(schema),
    classes,
    other: otherId,
  };
}

/// [schema] with every object closed (`additionalProperties: false`), as
/// Claude's structured outputs need it; OnlineSpec.claudeSchema in the app.
function closeObjects(node) {
  if (Array.isArray(node)) return node.map(closeObjects);
  if (node !== null && typeof node === 'object') {
    const copy = {};
    for (const [key, value] of Object.entries(node)) copy[key] = closeObjects(value);
    if (copy.type === 'object') copy.additionalProperties = false;
    return copy;
  }
  return node;
}

/// The Gemini request the app's _askGemini sends.
export function geminiRequest(info, spec, photoBase64) {
  return {
    model: info.id,
    input: [
      { type: 'text', text: spec.prompt },
      { type: 'image', data: photoBase64, mime_type: 'image/jpeg' },
    ],
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: spec.schema,
    },
    generation_config: {
      seed: 0,
      ...(info.thinking_level ? { thinking_level: info.thinking_level } : {}),
    },
    store: false,
  };
}

/// The Claude request the app's OnlineRecognizer.claudeRequest sends: the
/// photo, then the instructions, the answer held to the closed schema. No
/// prefill and no temperature (API version 2026-10-21 refuses it).
export function claudeRequest(info, spec, photoBase64) {
  return {
    model: info.id,
    max_tokens: claudeMaxTokens,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'image',
            source: { type: 'base64', media_type: 'image/jpeg', data: photoBase64 },
          },
          { type: 'text', text: spec.prompt },
        ],
      },
    ],
    output_config: {
      ...(info.effort ? { effort: info.effort } : {}),
      format: { type: 'json_schema', schema: spec.claudeSchema },
    },
    ...(info.server_fallback ? { fallbacks: 'default' } : {}),
  };
}

/// The JSON text of a model's answer, wherever the response keeps it: the
/// first `text` that holds "foods". OnlineScan.fromResponse looks the same way.
export function findAnswer(node) {
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findAnswer(item);
      if (found !== null) return found;
    }
    return null;
  }
  if (node !== null && typeof node === 'object') {
    if (typeof node.text === 'string' && node.text.includes('"foods"')) {
      return node.text;
    }
    return findAnswer(Object.values(node));
  }
  return null;
}

/// Only what the app uses from the answer: each food's class, name and
/// grams. Anything else the model wrote is dropped.
export function cleanFoods(answerText) {
  const parsed = JSON.parse(answerText);
  const foods = Array.isArray(parsed?.foods) ? parsed.foods : [];
  return JSON.stringify({
    foods: foods
      .filter((food) => food !== null && typeof food === 'object')
      .slice(0, 30)
      .map((food) => ({
        class: typeof food.class === 'string' ? food.class.slice(0, 40) : '',
        name: typeof food.name === 'string' ? food.name.trim().slice(0, 80) : '',
        grams: typeof food.grams === 'number' && Number.isFinite(food.grams)
          ? food.grams
          : null,
      })),
  });
}

/// The date in Los Angeles: the day's count resets at Pacific midnight, when
/// the app's quota pause ends (quotaResumesAt reads "PerDay" that way).
export function pacificDate(now) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/// Whether [code] is one of the comma-separated [codes], compared in
/// constant time so the answer time does not tell how close a guess was.
export function inviteOk(code, codes) {
  if (typeof code !== 'string' || code.trim() === '') return false;
  const given = createHash('sha256').update(code.trim()).digest();
  let ok = false;
  for (const known of (codes ?? '').split(',')) {
    if (known.trim() === '') continue;
    const expected = createHash('sha256').update(known.trim()).digest();
    if (timingSafeEqual(given, expected)) ok = true;
  }
  return ok;
}

/// Counts a scan in Upstash Redis (its REST API, no client library) and
/// returns the day's count for the code. Keys last two days.
export function upstashCounter(url, token, fetchImpl = fetch) {
  return async (key) => {
    const response = await fetchImpl(`${url.replace(/\/$/, '')}/pipeline`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify([
        ['INCR', key],
        ['EXPIRE', key, 172800],
      ]),
    });
    if (!response.ok) throw new Error(`Upstash HTTP ${response.status}`);
    const [incr] = await response.json();
    if (typeof incr?.result !== 'number') throw new Error('Upstash: no count');
    return incr.result;
  };
}

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

const fail = (status, message) => json(status, { error: { code: status, message } });

/// 429 in Google's shape with a per-day quota, so the app pauses AI scans
/// until Pacific midnight.
const dailyLimitReached = () =>
  json(429, {
    error: {
      code: 429,
      message: 'This invite code has no scans left today.',
      details: [{ violations: [{ quotaId: 'RelayScansPerDay' }] }],
    },
  });

/// The same for a device that sent its photos of the day. [resumesAt] tells
/// the app when to ask again; the count is of the day in Vietnam.
const deviceLimitReached = (now) =>
  json(429, {
    error: {
      code: 429,
      message: 'This device has no scans left today.',
      details: [{
        violations: [{ quotaId: 'RelayScansPerDayPerDevice' }],
        resumesAt: nextVietnamMidnight(now),
      }],
    },
  });

/// Answers that mean no model looked at the photo, so it is not counted.
const notScanned = new Set([429, 500, 503]);

function isJpeg(bytes) {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

/// One scan. [deps]:
/// - env: ALLOWED_MODELS, INVITE_CODES, DAILY_LIMIT, DEVICE_DAILY_LIMIT,
///   GEMINI_API_KEY, ANTHROPIC_API_KEY, UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN
///   (or KV_REST_API_URL, KV_REST_API_TOKEN, as Vercel's Upstash store
///   names them);
/// - spec: from [loadSpec];
/// - fetch: for Gemini and Upstash;
/// - Anthropic: the SDK's client class (its error classes are used too);
/// - now: the clock;
/// - foods: () => the FoodIndex for v2 answers, or null; optional.
export async function handleScan(request, deps) {
  const { env, spec } = deps;
  const started = deps.now().getTime();
  if (request.method !== 'POST') return fail(405, 'POST only');
  if (!env.INVITE_CODES) return fail(500, 'The relay has no invite codes set.');
  if (!inviteOk(request.headers.get('x-invite-code'), env.INVITE_CODES)) {
    return fail(401, 'Invite code not accepted.');
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'The body is not JSON.');
  }
  const allowed = (env.ALLOWED_MODELS ?? defaultAllowedModels.join(','))
    .split(',')
    .map((name) => name.trim())
    .filter((name) => name.length > 0);
  const kind = body?.model;
  if (typeof kind !== 'string' || !allowed.includes(kind) || !spec.models[kind]) {
    return fail(400, 'This model is not offered here.');
  }
  const info = spec.models[kind];
  const version = body.v ?? 1;
  if (version !== 1 && version !== 2) return fail(400, 'Unknown scan version.');
  const image = body?.image;
  if (typeof image !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(image)) {
    return fail(400, 'The photo is missing.');
  }
  const bytes = Buffer.from(image, 'base64');
  if (bytes.length > maxPhotoBytes) return fail(413, 'The photo is too large.');
  if (!isJpeg(bytes)) return fail(400, 'The photo is not a JPEG.');

  const device = deviceCount(request, env, deps.now());
  if (device.reached) return deviceLimitReached(deps.now());

  // Counted before the model is asked: a failed scan still used the model.
  const redisUrl = env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL;
  const redisToken = env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN;
  if (!redisUrl || !redisToken) {
    console.warn('No daily limit per invite code: the Upstash store is not connected (docs/WEB_VERCEL.md).');
  } else {
    const set = Number.parseInt(env.DAILY_LIMIT ?? '', 10);
    // 0 stops all scans.
    const limit = Number.isNaN(set) ? defaultDailyLimit : set;
    const code = request.headers.get('x-invite-code').trim();
    const key = `scan:${createHash('sha256').update(code).digest('hex').slice(0, 16)}:` +
      pacificDate(deps.now());
    try {
      const count = await upstashCounter(redisUrl, redisToken, deps.fetch)(key);
      if (count > limit) return dailyLimitReached();
    } catch (error) {
      // The counter being down should not stop the meal from being scanned.
      console.error('Daily count not checked:', error.message);
    }
  }

  const provider = info.provider ?? 'google';
  const ask = (asked, timeoutMs = modelTimeoutMs) => provider === 'anthropic'
    ? askClaude(info, asked, image, timeoutMs, deps)
    : askGemini(info, asked, image, timeoutMs, deps);
  const answerScan = async () => {
    if (version === 2) {
      const result = await scanV2({
        ask, foods: deps.foods, model: kind, elapsed: () => deps.now().getTime() - started,
      });
      return result.error ?? json(200, result.body);
    }
    const answer = await ask(spec);
    return answer.error ?? json(200, { model: kind, text: cleanFoods(answer.text) });
  };
  const response = await answerScan().catch(() => fail(502, 'The answer could not be read.'));
  if (!notScanned.has(response.status)) response.headers.append('set-cookie', device.next());
  return response;
}

/// Asks with [asked] (prompt and schemas) and gives `{ text }`, the JSON text
/// of the answer, or `{ error }`, the response for the browser.
async function askGemini(info, asked, image, timeoutMs, { env, fetch: fetchImpl }) {
  if (!env.GEMINI_API_KEY) return { error: fail(500, 'The relay has no Gemini key set.') };
  let response;
  try {
    response = await fetchImpl(geminiEndpoint, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-goog-api-key': env.GEMINI_API_KEY,
      },
      body: JSON.stringify(geminiRequest(info, asked, image)),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    if (error?.name === 'TimeoutError') return { error: fail(504, 'Gemini took too long.') };
    return { error: fail(502, 'Gemini could not be reached.') };
  }
  const text = await response.text();
  if (response.status === 429) {
    // Google's own body says which quota ran out and for how long.
    return {
      error: new Response(text, {
        status: 429,
        headers: { 'content-type': 'application/json; charset=utf-8' },
      }),
    };
  }
  if (response.status === 500 || response.status === 503) {
    return { error: fail(503, 'Gemini is overloaded.') };
  }
  if (response.status !== 200) {
    console.error(`Gemini HTTP ${response.status}: ${text.slice(0, 300)}`);
    return { error: fail(502, `Gemini answered HTTP ${response.status}.`) };
  }
  try {
    const answer = findAnswer(JSON.parse(text));
    if (answer === null) return { error: fail(502, 'No answer in the response.') };
    return { text: answer };
  } catch {
    return { error: fail(502, 'The answer could not be read.') };
  }
}

async function askClaude(info, asked, image, timeoutMs, { env, Anthropic }) {
  if (!env.ANTHROPIC_API_KEY) return { error: fail(500, 'The relay has no Claude key set.') };
  const client = new Anthropic({
    apiKey: env.ANTHROPIC_API_KEY,
    // The app retries an overloaded model itself, within its own wait.
    maxRetries: 0,
    timeout: timeoutMs,
  });
  let message;
  try {
    message = await client.messages.create(
      claudeRequest(info, asked, image),
      info.server_fallback ? { headers: { 'anthropic-beta': claudeFallbackBeta } } : {},
    );
  } catch (error) {
    if (error instanceof Anthropic.APIConnectionTimeoutError) {
      return { error: fail(504, 'Claude took too long.') };
    }
    if (error instanceof Anthropic.RateLimitError) {
      return { error: fail(429, 'Claude rate limit reached.') };
    }
    if (error instanceof Anthropic.AuthenticationError ||
        error instanceof Anthropic.PermissionDeniedError) {
      console.error('The relay\'s Claude key was refused.');
      return { error: fail(502, 'The relay\'s Claude key was refused.') };
    }
    if (error instanceof Anthropic.APIError &&
        [500, 503, 529].includes(error.status)) {
      return { error: fail(503, 'Claude is overloaded.') };
    }
    if (error instanceof Anthropic.APIConnectionError) {
      return { error: fail(502, 'Claude could not be reached.') };
    }
    console.error('Claude failed:', error?.status ?? '', error?.message ?? error);
    return { error: fail(502, 'Claude failed.') };
  }
  // stop_reason first: a refusal or a cut-off answer may not match the schema.
  if (message.stop_reason === 'refusal') {
    return { error: fail(422, `Claude declined (${message.stop_details?.category ?? 'no category'}).`) };
  }
  if (message.stop_reason === 'max_tokens') {
    return { error: fail(502, 'Claude\'s answer was cut off.') };
  }
  const answer = findAnswer(message.content);
  if (answer === null) return { error: fail(502, 'No answer in Claude\'s message.') };
  return { text: answer };
}
