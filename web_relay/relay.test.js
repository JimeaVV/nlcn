// node --test web_relay/  (npm test)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import Anthropic from '@anthropic-ai/sdk';

import {
  claudeFallbackBeta,
  cleanFoods,
  defaultAllowedModels,
  findAnswer,
  geminiEndpoint,
  handleScan,
  inviteOk,
  loadSpec,
  pacificDate,
} from './relay.js';

const root = new URL('../', import.meta.url);
const spec = loadSpec(
  readFileSync(new URL('assets/models/online_classes.json', root), 'utf8'),
  readFileSync(new URL('assets/models/detector_classes.txt', root), 'utf8'),
);

// A tiny JPEG header is enough: the relay checks the magic bytes only.
const photo = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]).toString('base64');
const answer = JSON.stringify({
  foods: [
    { class: 'com', name: 'steamed rice', grams: 180, extra: 'dropped' },
    { class: 'khac', name: 'pickles', grams: 20 },
  ],
});

// Both providers, so the Gemini path stays tested; the deployed default is
// Claude Haiku alone.
const env = {
  ALLOWED_MODELS: 'lite,haiku',
  INVITE_CODES: 'nha-minh, ban-be',
  GEMINI_API_KEY: 'test-gemini-key',
  ANTHROPIC_API_KEY: 'test-claude-key',
};

function scan({ model = 'lite', code = 'ban-be', image = photo, method = 'POST' } = {}) {
  return new Request('https://example.test/api/scan', {
    method,
    headers: { 'content-type': 'application/json', 'x-invite-code': code },
    body: method === 'POST' ? JSON.stringify({ model, image }) : undefined,
  });
}

/// A fetch that records its calls and answers from [routes] by URL prefix.
function fakeFetch(routes) {
  const calls = [];
  const impl = async (url, init) => {
    calls.push({ url: String(url), init });
    for (const [prefix, reply] of Object.entries(routes)) {
      if (String(url).startsWith(prefix)) return reply(url, init);
    }
    throw new Error(`unexpected fetch ${url}`);
  };
  impl.calls = calls;
  return impl;
}

const geminiOk = () =>
  new Response(JSON.stringify({ outputs: [{ type: 'text', text: answer }] }), { status: 200 });

/// The SDK's client class with messages.create answered by [create]; its
/// error classes stay the real ones.
function fakeAnthropic(create) {
  const made = [];
  // Extending the real class keeps its error classes (statics it inherits).
  class Fake extends Anthropic {
    constructor(options) {
      super(options);
      made.push(options);
      this.messages = { create: (body, requestOptions) => create(body, requestOptions) };
    }
  }
  Fake.made = made;
  return Fake;
}

const deps = (overrides = {}) => ({
  env,
  spec,
  fetch: fakeFetch({ [geminiEndpoint]: geminiOk }),
  Anthropic: fakeAnthropic(async () => {
    throw new Error('Claude not expected');
  }),
  now: () => new Date('2026-12-12T08:00:00Z'),
  ...overrides,
});

test('builds the prompt and schema the app sends (test/fixtures/gemini_request.json)', () => {
  const fixture = JSON.parse(
    readFileSync(new URL('test/fixtures/gemini_request.json', root), 'utf8'),
  );
  assert.equal(spec.prompt, fixture.prompt);
  assert.deepEqual(spec.schema, fixture.schema);
  assert.equal(spec.models.lite.id, fixture.model);
});

test('closes every object in the Claude schema', () => {
  assert.equal(spec.claudeSchema.additionalProperties, false);
  assert.equal(spec.claudeSchema.properties.foods.items.additionalProperties, false);
  assert.equal(spec.schema.additionalProperties, undefined);
});

test('accepts only the listed invite codes', () => {
  assert.equal(inviteOk('ban-be', 'nha-minh, ban-be'), true);
  assert.equal(inviteOk(' nha-minh ', 'nha-minh,ban-be'), true);
  assert.equal(inviteOk('ban', 'nha-minh,ban-be'), false);
  assert.equal(inviteOk('', 'nha-minh'), false);
  assert.equal(inviteOk(null, 'nha-minh'), false);
  assert.equal(inviteOk('x', ''), false);
});

test('keeps only class, name and grams of each food', () => {
  const foods = JSON.parse(cleanFoods(answer)).foods;
  assert.deepEqual(foods[0], { class: 'com', name: 'steamed rice', grams: 180 });
  assert.equal(foods.length, 2);
  assert.deepEqual(JSON.parse(cleanFoods('{"other": 1}')), { foods: [] });
});

test('finds the answer wherever the response keeps it', () => {
  assert.equal(findAnswer({ a: [{ b: { text: answer } }] }), answer);
  assert.equal(findAnswer([{ type: 'thinking', thinking: 'x' }, { type: 'text', text: answer }]), answer);
  assert.equal(findAnswer({ text: 'no foods here' }), null);
});

test('counts days in Los Angeles', () => {
  assert.equal(pacificDate(new Date('2026-12-12T07:59:00Z')), '2026-12-11');
  assert.equal(pacificDate(new Date('2026-12-12T08:01:00Z')), '2026-12-12');
});

test('refuses other methods, unknown codes and a relay with no codes', async () => {
  assert.equal((await handleScan(scan({ method: 'GET' }), deps())).status, 405);
  assert.equal((await handleScan(scan({ code: 'guess' }), deps())).status, 401);
  assert.equal(
    (await handleScan(scan(), deps({ env: { ...env, INVITE_CODES: '' } }))).status,
    500,
  );
});

test('tells a good invite code from a bad one without a scan', async () => {
  // Settings checks a code with an empty request: nothing is counted or asked.
  const deps = { env: { ...env, UPSTASH_REDIS_REST_URL: 'https://redis.test', UPSTASH_REDIS_REST_TOKEN: 'x' }, spec, fetch: fakeFetch({}), now: () => new Date() };
  const check = (code) => handleScan(new Request('https://example.test/api/scan', { method: 'POST', headers: { 'x-invite-code': code } }), deps);
  assert.equal((await check('khong-co')).status, 401);
  assert.equal((await check('ban-be')).status, 400);
  assert.equal(deps.fetch.calls.length, 0);
});

test('refuses models outside ALLOWED_MODELS and photos that are not JPEG', async () => {
  assert.equal((await handleScan(scan({ model: 'opus' }), deps())).status, 400);
  assert.equal((await handleScan(scan({ model: 'nope' }), deps())).status, 400);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1]).toString('base64');
  assert.equal((await handleScan(scan({ image: png }), deps())).status, 400);
  assert.equal((await handleScan(scan({ image: 'not base64!' }), deps())).status, 400);
  const opened = deps({ env: { ...env, ALLOWED_MODELS: 'lite,strong' } });
  assert.equal((await handleScan(scan({ model: 'strong' }), opened)).status, 200);
});

test('allows only Claude Haiku unless ALLOWED_MODELS says otherwise', async () => {
  const { ALLOWED_MODELS, GEMINI_API_KEY, ...deployed } = env;
  assert.deepEqual(defaultAllowedModels, ['haiku']);
  const refused = await handleScan(scan({ model: 'lite' }), deps({ env: deployed }));
  assert.equal(refused.status, 400);
});

test('asks Gemini with the key and answers only the foods', async () => {
  const fetchImpl = fakeFetch({ [geminiEndpoint]: geminiOk });
  const response = await handleScan(scan(), deps({ fetch: fetchImpl }));
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.model, 'lite');
  assert.deepEqual(JSON.parse(body.text).foods[0], {
    class: 'com',
    name: 'steamed rice',
    grams: 180,
  });
  const [call] = fetchImpl.calls;
  assert.equal(call.init.headers['x-goog-api-key'], 'test-gemini-key');
  const sent = JSON.parse(call.init.body);
  assert.equal(sent.model, 'gemini-3.5-flash-lite');
  assert.equal(sent.input[0].text, spec.prompt);
  assert.equal(sent.input[1].data, photo);
  assert.equal(sent.store, false);
  // The key never goes back to the browser.
  assert.ok(!JSON.stringify(body).includes('test-gemini-key'));
});

test('passes Gemini quota and overload on in the app\'s terms', async () => {
  const quota = JSON.stringify({
    error: { code: 429, details: [{ violations: [{ quotaId: 'GenerateRequestsPerDayPerProject' }] }] },
  });
  let response = await handleScan(scan(), deps({
    fetch: fakeFetch({ [geminiEndpoint]: () => new Response(quota, { status: 429 }) }),
  }));
  assert.equal(response.status, 429);
  assert.match(await response.text(), /PerDay/);
  response = await handleScan(scan(), deps({
    fetch: fakeFetch({ [geminiEndpoint]: () => new Response('{}', { status: 503 }) }),
  }));
  assert.equal(response.status, 503);
  response = await handleScan(scan(), deps({
    fetch: fakeFetch({ [geminiEndpoint]: () => new Response('{}', { status: 400 }) }),
  }));
  assert.equal(response.status, 502);
});

test('asks Claude through the SDK with the app\'s request', async () => {
  let sent;
  let sentOptions;
  const Fake = fakeAnthropic(async (body, options) => {
    sent = body;
    sentOptions = options;
    return { model: body.model, stop_reason: 'end_turn', content: [{ type: 'text', text: answer }] };
  });
  const response = await handleScan(scan({ model: 'haiku' }), deps({ Anthropic: Fake }));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).model, 'haiku');
  assert.equal(Fake.made[0].apiKey, 'test-claude-key');
  assert.equal(Fake.made[0].maxRetries, 0);
  assert.equal(sent.model, 'claude-haiku-5-5');
  assert.equal(sent.messages.at(-1).role, 'user');
  assert.equal(sent.messages[0].content[0].source.data, photo);
  assert.equal(sent.output_config.format.type, 'json_schema');
  assert.equal(sent.temperature, undefined);
  assert.equal(sent.fallbacks, undefined);
  assert.deepEqual(sentOptions, {});
});

test('sends the fallback beta only for models that set server_fallback', async () => {
  let sent;
  let sentOptions;
  const Fake = fakeAnthropic(async (body, options) => {
    sent = body;
    sentOptions = options;
    return { model: body.model, stop_reason: 'end_turn', content: [{ type: 'text', text: answer }] };
  });
  const opened = deps({ Anthropic: Fake, env: { ...env, ALLOWED_MODELS: 'sonnet' } });
  assert.equal((await handleScan(scan({ model: 'sonnet' }), opened)).status, 200);
  assert.equal(sent.fallbacks, spec.models.sonnet.server_fallback ? 'default' : undefined);
  if (spec.models.sonnet.server_fallback) {
    assert.equal(sentOptions.headers['anthropic-beta'], claudeFallbackBeta);
  }
});

test('reads Claude\'s stop_reason before its answer', async () => {
  const refused = fakeAnthropic(async () => ({
    stop_reason: 'refusal',
    stop_details: { category: 'cyber' },
    content: [],
  }));
  let response = await handleScan(scan({ model: 'haiku' }), deps({ Anthropic: refused }));
  assert.equal(response.status, 422);
  const cut = fakeAnthropic(async () => ({ stop_reason: 'max_tokens', content: [] }));
  response = await handleScan(scan({ model: 'haiku' }), deps({ Anthropic: cut }));
  assert.equal(response.status, 502);
});

test('maps Claude errors to the statuses the app retries or reports', async () => {
  const throwing = (error) => fakeAnthropic(async () => {
    throw error;
  });
  const overloaded = new Anthropic.APIError(529, { type: 'error' }, 'overloaded', new Headers());
  let response = await handleScan(scan({ model: 'haiku' }), deps({ Anthropic: throwing(overloaded) }));
  assert.equal(response.status, 503);
  const limited = new Anthropic.RateLimitError(429, { type: 'error' }, 'limited', new Headers());
  response = await handleScan(scan({ model: 'haiku' }), deps({ Anthropic: throwing(limited) }));
  assert.equal(response.status, 429);
  const timeout = new Anthropic.APIConnectionTimeoutError();
  response = await handleScan(scan({ model: 'haiku' }), deps({ Anthropic: throwing(timeout) }));
  assert.equal(response.status, 504);
});

test('stops a code at DAILY_LIMIT scans a day, in Google\'s per-day shape', async () => {
  const counts = new Map();
  const upstash = 'https://redis.example.test';
  const fetchImpl = fakeFetch({
    [geminiEndpoint]: geminiOk,
    [upstash]: (_, init) => {
      const [[, key]] = JSON.parse(init.body);
      counts.set(key, (counts.get(key) ?? 0) + 1);
      return new Response(JSON.stringify([{ result: counts.get(key) }, { result: 1 }]));
    },
  });
  const limited = deps({
    fetch: fetchImpl,
    env: {
      ...env,
      DAILY_LIMIT: '2',
      UPSTASH_REDIS_REST_URL: upstash,
      UPSTASH_REDIS_REST_TOKEN: 'token',
    },
  });
  assert.equal((await handleScan(scan(), limited)).status, 200);
  assert.equal((await handleScan(scan(), limited)).status, 200);
  const third = await handleScan(scan(), limited);
  assert.equal(third.status, 429);
  assert.match(await third.text(), /PerDay/);
  // Another code has its own count.
  assert.equal((await handleScan(scan({ code: 'nha-minh' }), limited)).status, 200);
  // The code itself is not stored, only a hash of it.
  assert.ok([...counts.keys()].every((key) => !key.includes('ban-be')));
});

/// Sends photos one after another as one browser: keeps the relay's cookie.
function browser(options) {
  let cookie = '';
  return {
    set: (value) => { cookie = value; },
    get cookie() { return cookie; },
    async scan(more = {}) {
      const request = scan();
      if (cookie) request.headers.set('cookie', `other=1; ${cookie}`);
      const response = await handleScan(request, deps({ ...options, ...more }));
      const given = response.headers.get('set-cookie');
      if (given) cookie = given.split(';')[0];
      return response;
    },
  };
}

test('stops a device after 7 photos a day, until midnight in Vietnam', async () => {
  const fetchImpl = fakeFetch({ [geminiEndpoint]: geminiOk });
  const evening = () => new Date('2026-12-22T16:30:00Z');
  const phone = browser({ fetch: fetchImpl, now: evening });
  for (let photo = 1; photo <= 7; photo++) {
    const response = await phone.scan();
    assert.equal(response.status, 200, `photo ${photo}`);
    assert.match(response.headers.get('set-cookie'), /HttpOnly; Secure; SameSite=Strict/);
  }
  const eighth = await phone.scan();
  assert.equal(eighth.status, 429);
  const [detail] = (await eighth.json()).error.details;
  assert.match(detail.violations[0].quotaId, /PerDay/);
  assert.equal(detail.resumesAt, Date.parse('2026-12-22T17:00:00Z'));
  assert.equal(fetchImpl.calls.length, 7);
  // Another device has its own photos, and the next day starts again.
  assert.equal((await browser({ fetch: fetchImpl, now: evening }).scan()).status, 200);
  assert.equal((await phone.scan({ now: () => new Date('2026-12-22T17:00:00Z') })).status, 200);
});

test('a device cannot write its own count', async () => {
  const phone = browser({
    fetch: fakeFetch({ [geminiEndpoint]: geminiOk }), env: { ...env, DEVICE_DAILY_LIMIT: '2' },
  });
  await phone.scan();
  const [name, value] = phone.cookie.split('=');
  const [day, , signature] = value.split('.');
  await phone.scan();
  assert.equal((await phone.scan()).status, 429);
  // An invented count is not believed: it counts as none, never as less than none.
  for (const forged of [`${day}.-90.${signature}`, `${day}.0.${signature}`, `${day}.0.${'a'.repeat(43)}`, 'x']) {
    phone.set(`${name}=${forged}`);
    const response = await phone.scan();
    assert.equal(response.status, 200);
    assert.match(response.headers.get('set-cookie'), new RegExp(`^mr_scans=${day}\\.1\\.`));
  }
});

test('counts only photos a model looked at; 0 stops every device', async () => {
  const overloaded = browser({
    fetch: fakeFetch({ [geminiEndpoint]: () => new Response('busy', { status: 503 }) }),
  });
  assert.equal((await overloaded.scan()).status, 503);
  assert.equal(overloaded.cookie, '');
  const failed = browser({
    fetch: fakeFetch({ [geminiEndpoint]: () => new Response('{}', { status: 200 }) }),
  });
  assert.equal((await failed.scan()).status, 502);
  assert.match(failed.cookie, /^mr_scans=\d+\.1\./);
  const none = browser({ env: { ...env, DEVICE_DAILY_LIMIT: '0' } });
  assert.equal((await none.scan()).status, 429);
});

test('counts with the names Vercel gives the store, and 0 stops all scans', async () => {
  const fetchImpl = fakeFetch({
    [geminiEndpoint]: geminiOk,
    'https://redis.example.test': () => new Response(JSON.stringify([{ result: 1 }, { result: 1 }])),
  });
  const store = { KV_REST_API_URL: 'https://redis.example.test', KV_REST_API_TOKEN: 't' };
  const ask = (more) => handleScan(scan(), deps({ fetch: fetchImpl, env: { ...env, ...store, ...more } }));
  assert.equal((await ask({})).status, 200);
  assert.equal(fetchImpl.calls.filter(({ url }) => url.includes('redis')).length, 1);
  assert.equal((await ask({ DAILY_LIMIT: '0' })).status, 429);
  assert.equal(fetchImpl.calls.filter(({ url }) => url.startsWith(geminiEndpoint)).length, 1);
});

test('scans on when the counter is down', async () => {
  const fetchImpl = fakeFetch({
    [geminiEndpoint]: geminiOk,
    'https://redis.example.test': () => new Response('down', { status: 500 }),
  });
  const response = await handleScan(scan(), deps({
    fetch: fetchImpl,
    env: { ...env, UPSTASH_REDIS_REST_URL: 'https://redis.example.test', UPSTASH_REDIS_REST_TOKEN: 't' },
  }));
  assert.equal(response.status, 200);
});
