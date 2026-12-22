// Scan answer v2: node --test web_relay/  (npm test)
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

import Anthropic from '@anthropic-ai/sdk';

import { evaluate, summary } from '../tool/food_db/evaluate.mjs';
import { matcherFiles } from '../tool/food_db/sync_matcher.mjs';
import { foodIndexFrom } from './food_files.js';
import { handleScan, loadSpec, maxPhotoBytes } from './relay.js';
import { choicePrompt, cleanItems, groundingStartMs, namePrompt, openQuestions } from './scan_v2.js';

const root = new URL('../', import.meta.url);
const spec = loadSpec(
  readFileSync(new URL('assets/models/online_classes.json', root), 'utf8'),
  readFileSync(new URL('assets/models/detector_classes.txt', root), 'utf8'),
);
const foods = foodIndexFrom(root);
const photo = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]).toString('base64');

const seen = (fields) => ({
  name_vi: '', name_en: '', terms: [], kind: 'food', prep: '', parts: [],
  amount: 250, unit: 'g', iced: false, cue: 'cái ly', confidence: 'high', ...fields,
});
const cocoa = seen({ name_vi: 'Cacao sữa đá', name_en: 'Iced cocoa with milk', kind: 'drink', unit: 'ml', amount: 320, iced: true });
const odd = seen({ name_vi: 'Sinh tố thanh long', name_en: 'Dragon fruit smoothie', kind: 'drink', unit: 'ml' });

/// A Claude that gives [answers] in turn and keeps the requests.
function claude(...answers) {
  const requests = [];
  const options = [];
  class Fake extends Anthropic {
    constructor(given) {
      super(given);
      options.push(given);
      this.messages = {
        create: async (body) => {
          requests.push(body);
          const answer = answers[requests.length - 1];
          if (answer instanceof Error) throw answer;
          return typeof answer === 'function'
            ? answer(body)
            : { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(answer) }] };
        },
      };
    }
  }
  return { Fake, requests, options };
}

async function scan(fake, { body = {}, code = 'ban-be', ...overrides } = {}) {
  const response = await handleScan(
    new Request('https://example.test/api/scan', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-invite-code': code },
      body: JSON.stringify({ v: 2, model: 'haiku', image: photo, ...body }),
    }),
    {
      env: { INVITE_CODES: 'ban-be', ANTHROPIC_API_KEY: 'test-claude-key' },
      spec, foods, Anthropic: fake.Fake,
      fetch: async () => { throw new Error('fetch not expected'); },
      now: () => new Date('2026-12-12T08:00:00Z'),
      ...overrides,
    },
  );
  return { status: response.status, body: await response.json() };
}

test('the matcher copies are up to date (node tool/food_db/sync_matcher.mjs)', () => {
  const files = matcherFiles();
  assert.deepEqual(readdirSync(new URL('./food/', import.meta.url)).sort(), [...files.keys()].sort());
  for (const [name, code] of files) {
    const copy = readFileSync(new URL(`./food/${name}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
    assert.equal(copy, code.replaceAll('\r\n', '\n'), name);
  }
});

test('a food the list has for sure takes one call and is not limited to the classes', async () => {
  const fake = claude({ foods: [cocoa] });
  const { status, body } = await scan(fake);
  assert.equal(status, 200);
  assert.equal(fake.requests.length, 1);
  assert.deepEqual(body, { v: 2, model: 'haiku', items: [{ ...cocoa, choice: null }] });
  const [request] = fake.requests;
  assert.equal(request.messages[0].content[1].text, namePrompt);
  const schema = JSON.stringify(request.output_config.format.schema);
  assert.ok(!schema.includes('khac') && !/kcal|calor|protein/i.test(schema));
});

test('an unsure food is asked again with the nearest foods of the list', async () => {
  let offered;
  const fake = claude({ foods: [cocoa, odd] }, (request) => {
    offered = request.messages[0].content[1].text;
    const pick = Number(/(\d+)\. Sinh tố trái cây \//.exec(offered)[1]);
    return { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ foods: [{ food: 1, choice: pick }] }) }] };
  });
  const { body } = await scan(fake);
  assert.equal(fake.requests.length, 2);
  assert.ok(offered.includes('Food 1: Sinh tố thanh long') && !offered.includes('Food 2'));
  assert.equal(fake.requests[1].messages[0].content[0].source.data, photo);
  assert.equal(body.items[0].choice, null);
  assert.equal(foods().byId.get(body.items[1].choice).nameVi, 'Sinh tố trái cây');
});

test('"no entry fits" and answers outside the list are kept apart', async () => {
  const none = await scan(claude({ foods: [odd] }, { foods: [{ food: 1, choice: 0 }] }));
  assert.equal(none.body.items[0].choice, 'none');
  const wild = await scan(claude({ foods: [odd] }, { foods: [{ food: 1, choice: 99 }, { food: 7, choice: 1 }, null] }));
  assert.equal(wild.body.items[0].choice, null);
});

test('the scan still answers when step 2 fails, is late, or has no food list', async () => {
  const failed = await scan(claude({ foods: [odd] }, new Error('down')));
  assert.equal(failed.status, 200);
  assert.equal(failed.body.items[0].choice, null);

  const garbled = await scan(claude({ foods: [odd] }, { foods: 3 }));
  assert.equal(garbled.status, 200);

  const slow = claude({ foods: [odd] });
  let time = 0;
  const late = await scan(slow, { now: () => new Date(1e12 + (time++ ? groundingStartMs : 0)) });
  assert.equal(late.status, 200);
  assert.equal(slow.requests.length, 1);

  const bare = claude({ foods: [odd] });
  assert.equal((await scan(bare, { foods: undefined })).status, 200);
  assert.equal(bare.requests.length, 1);
  assert.equal(foodIndexFrom(new URL('file:///D:/nowhere/'))(), null);
});

test('step 2 gets a shorter wait than step 1, within the 30 s of the function', async () => {
  const fake = claude({ foods: [odd] }, { foods: [] });
  await scan(fake);
  const [first, second] = fake.options.map((given) => given.timeout);
  assert.ok(first <= 25_000);
  assert.ok(groundingStartMs + second <= 26_000);
});

test('keeps only the contract fields and sane values', () => {
  const [item, ...rest] = cleanItems(JSON.stringify({
    foods: [
      { ...cocoa, kcal: 900, name_vi: `  Cacao\n\u0000sữa ${'x'.repeat(200)}`, amount: -5, unit: 'cup', kind: 'meal',
        confidence: 'certain', terms: [1, 'cocoa', '', 'a', 'b', 'c', 'd', 'e'], iced: 'yes',
        parts: [{ name_vi: 'sữa', name_en: 'milk', grams: 1e9, kcal: 5 }, null, { grams: 5 }] },
      null, 'x', { name_vi: '', name_en: ' ' },
    ],
  }));
  assert.equal(rest.length, 0);
  assert.equal('kcal' in item, false);
  assert.ok(item.name_vi.startsWith('Cacao sữa x') && item.name_vi.length === 80);
  assert.deepEqual([item.amount, item.unit, item.kind, item.confidence, item.iced], [null, 'g', 'food', 'low', false]);
  assert.deepEqual(item.terms, ['cocoa', 'a', 'b', 'c', 'd']);
  assert.deepEqual(item.parts, [{ name_vi: 'sữa', name_en: 'milk', grams: null }]);
  assert.deepEqual(cleanItems('{"other":1}'), []);
  assert.equal(cleanItems(JSON.stringify({ foods: Array(50).fill(cocoa) })).length, 12);
});

test('v2 keeps the checks of v1: code, model, photo, version, daily count', async () => {
  const idle = claude();
  assert.equal((await scan(idle, { code: 'guess' })).status, 401);
  assert.equal((await scan(idle, { body: { model: 'opus' } })).status, 400);
  assert.equal((await scan(idle, { body: { image: 'bm90IGEganBlZw==' } })).status, 400);
  assert.equal((await scan(idle, { body: { v: 3 } })).status, 400);
  const big = Buffer.alloc(maxPhotoBytes + 1, 0xff).toString('base64');
  assert.equal((await scan(idle, { body: { image: big } })).status, 413);
  const limited = await scan(idle, {
    env: {
      INVITE_CODES: 'ban-be', ANTHROPIC_API_KEY: 'k', DAILY_LIMIT: '2',
      UPSTASH_REDIS_REST_URL: 'https://counter.test', UPSTASH_REDIS_REST_TOKEN: 't',
    },
    fetch: async () => new Response(JSON.stringify([{ result: 3 }, { result: 1 }])),
  });
  assert.equal(limited.status, 429);
  assert.equal(idle.requests.length, 0);
});

test('a refusal or a cut-off first answer is passed on as in v1', async () => {
  const refused = await scan(claude(() => ({ stop_reason: 'refusal', stop_details: { category: 'x' }, content: [] })));
  assert.equal(refused.status, 422);
  const cut = await scan(claude(() => ({ stop_reason: 'max_tokens', content: [] })));
  assert.equal(cut.status, 502);
});

test('the list in the step 2 prompt stays short', () => {
  const items = cleanItems(JSON.stringify({ foods: Array(12).fill(odd) }));
  const questions = openQuestions(items, foods());
  assert.equal(questions.length, 6);
  assert.ok(choicePrompt(questions).length < 6000);
});

test('the matcher keeps its accuracy on the held-out queries (tool/food_db/evaluate.mjs)', () => {
  const totals = summary(evaluate(foods()).heldOut);
  const share = ({ n, of }) => n / of;
  assert.ok(share(totals.top1) >= 0.9);
  assert.ok(share(totals.top3) >= 0.95);
  assert.ok(share(totals.wrongSure) <= 0.01);
  assert.equal(share(totals.unknownNotSure), 1);
});
