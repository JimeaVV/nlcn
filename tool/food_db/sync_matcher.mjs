// The scan server looks foods up with the same code as the web app. Vercel
// runs plain JavaScript, so this copies the TypeScript modules into
// web_relay/food/ without their types:
//
//   node tool/food_db/sync_matcher.mjs
//
// web_relay/scan_v2.test.js fails when the copies are out of date.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { basename, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const sources = [
  'engine/csv.ts', 'engine/foodVariant.ts', 'engine/vnFood.ts',
  'food/text.ts', 'food/foods.ts', 'food/foodIndex.ts', 'food/match.ts',
];

/** File name -> what web_relay/food/ should hold. */
export function matcherFiles() {
  return new Map(sources.map((source) => {
    const code = stripTypeScriptTypes(readFileSync(resolve(root, 'webapp/src', source), 'utf8').replaceAll('\r\n', '\n'))
      .replace(/(from\s+')(?:\.{1,2}\/)(?:\w+\/)?(\w+)'/g, "$1./$2.js'")
      .replace(/[ \t]+$/gm, '')
      .replace(/\n{3,}/g, '\n\n')
      .trimStart();
    return [basename(source).replace('.ts', '.js'),
      `// Generated from webapp/src/${source} by tool/food_db/sync_matcher.mjs: edit that file.\n${code}`];
  }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const folder = resolve(root, 'web_relay/food');
  mkdirSync(folder, { recursive: true });
  for (const [name, code] of matcherFiles()) writeFileSync(resolve(folder, name), code);
  console.log(`${sources.length} files in web_relay/food/`);
}
