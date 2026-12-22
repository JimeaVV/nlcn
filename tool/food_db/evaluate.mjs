// Measures the food matcher on eval_queries.jsonl, written by someone who had
// not seen the matcher, against eval_labels.jsonl:
//
//   node tool/food_db/evaluate.mjs            totals of both parts
//   node tool/food_db/evaluate.mjs --errors   tuning part only, with its errors
//
// 40% of the queries (chosen by a hash of their id) are held out: only their
// totals are ever printed, and nothing may be changed because of them.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { FoodIndex } from '../../web_relay/food/foodIndex.js';
import { parseFoods } from '../../web_relay/food/foods.js';
import { match } from '../../web_relay/food/match.js';
import { parseVnFoodData } from '../../web_relay/food/vnFood.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const lines = (path) => read(path).split('\n').filter(Boolean).map((line) => JSON.parse(line));

export function loadIndex() {
  const vn = '../../assets/data/vn_food/';
  const foods = '../../assets/data/foods/';
  return new FoodIndex(parseFoods(
    { foods: read(`${foods}foods.csv`), dishes: read(`${foods}dishes.csv`) },
    parseVnFoodData({
      components: read(`${vn}components.csv`), dishes: read(`${vn}dishes.csv`), dishNames: read(`${vn}dish_names.csv`),
    }),
  ));
}

export const isHeldOut = (id) => createHash('sha256').update(id).digest()[0] < 0.4 * 256;

/** Runs one query on the matcher alone, without step 2 of the relay. */
export function judge(index, query, label) {
  const { item } = query;
  const result = match(index, { nameVi: item.name_vi, nameEn: item.name_en, terms: item.terms, kind: item.kind });
  const ok = new Set(label.ok);
  const offered = [result.best, ...result.alternatives].filter(Boolean).map((food) => food.id);
  return {
    query, result, offered,
    known: ok.size > 0,
    top1: result.best !== null && ok.has(result.best.id),
    top3: offered.slice(0, 3).some((id) => ok.has(id)),
    top6: offered.some((id) => ok.has(id)),
    wrongSure: result.confidence === 'sure' && !ok.has(result.best.id),
  };
}

export function summary(results) {
  const known = results.filter((r) => r.known);
  const unknown = results.filter((r) => !r.known);
  const share = (list, test) => ({ n: list.filter(test).length, of: list.length });
  return {
    top1: share(known, (r) => r.top1),
    top3: share(known, (r) => r.top3),
    top6: share(known, (r) => r.top6),
    sureShare: share(known, (r) => r.result.confidence === 'sure'),
    wrongSure: share(results, (r) => r.wrongSure),
    knownRefused: share(known, (r) => r.result.confidence === 'none'),
    unknownNotSure: share(unknown, (r) => r.result.confidence !== 'sure'),
    unknownRefused: share(unknown, (r) => r.result.confidence === 'none'),
  };
}

export function evaluate(index) {
  const labels = new Map(lines('eval_labels.jsonl').map((label) => [label.id, label]));
  const results = lines('eval_queries.jsonl').map((query) => judge(index, query, labels.get(query.id)));
  return { tuning: results.filter((r) => !isHeldOut(r.query.id)), heldOut: results.filter((r) => isHeldOut(r.query.id)), labels };
}

if (process.argv[1]?.endsWith('evaluate.mjs')) {
  const start = performance.now();
  const index = loadIndex();
  const built = performance.now();
  const { tuning, heldOut, labels } = evaluate(index);
  const done = performance.now();
  const errors = process.argv.includes('--errors');
  for (const [name, results] of errors ? [['tuning', tuning]] : [['tuning', tuning], ['held out', heldOut]]) {
    console.log(`\n${name}: ${results.length} queries`);
    for (const [key, { n, of }] of Object.entries(summary(results))) {
      console.log(`  ${key.padEnd(15)} ${n}/${of} = ${((100 * n) / of).toFixed(1)}%`);
    }
  }
  console.log(`\nindex built in ${(built - start).toFixed(0)} ms, ${((done - built) / (tuning.length + heldOut.length)).toFixed(1)} ms per match`);
  if (errors) {
    for (const r of tuning) {
      if (r.known ? r.top1 && r.result.confidence === 'sure' : r.result.confidence === 'none') continue;
      const { item } = r.query;
      const mark = r.wrongSure ? 'WRONG-SURE' : r.top1 ? 'unsure' : r.top3 ? 'top3' : r.known ? 'MISS' : 'unknown';
      const name = (id) => `${id} ${index.byId.get(id)?.nameVi}`;
      console.log(`${mark} ${r.query.id} [${item.name_vi} | ${item.name_en} | ${item.terms.join(', ')}] ${r.result.confidence} -> `
        + `${r.offered.slice(0, 3).map(name).join(' / ')}  OK: ${labels.get(r.query.id).ok.slice(0, 3).map(name).join(' / ') || '-'}`);
    }
  }
}
