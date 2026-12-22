// Serves the web build and the relay on one port, like Vercel does, to try
// the web version on this computer (docs/WEB_VERCEL.md):
//   npm run build --prefix webapp && node web_relay/dev_server.js
// The relay reads INVITE_CODES, GEMINI_API_KEY, ANTHROPIC_API_KEY and the
// rest from the environment, as on Vercel. Never put a key in a file here.
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import Anthropic from '@anthropic-ai/sdk';

import { foodIndexFrom } from './food_files.js';
import { handleScan, loadSpec } from './relay.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const site = join(root, 'webapp', 'dist');
const vercel = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
// The patterns in vercel.json are plain enough to be read as regular expressions.
const matches = (rule, path) => new RegExp(`^${rule.source}$`).test(path);
const port = Number(process.env.PORT ?? 8787);
const spec = loadSpec(
  readFileSync(join(root, 'assets/models/online_classes.json'), 'utf8'),
  readFileSync(join(root, 'assets/models/detector_classes.txt'), 'utf8'),
);
const foods = foodIndexFrom(new URL('../', import.meta.url));
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary',
  '.woff2': 'font/woff2',
};

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);
  if (url.pathname === '/api/scan') {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const request = new Request(url, {
      method: req.method,
      headers: req.headers,
      body: req.method === 'POST' ? Buffer.concat(chunks) : undefined,
    });
    const response = await handleScan(request, {
      env: process.env,
      spec,
      foods,
      fetch,
      Anthropic,
      now: () => new Date(),
    });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
    console.log(`${req.method} /api/scan -> ${response.status}`);
    return;
  }
  const path = decodeURIComponent(url.pathname);
  let file = normalize(join(site, path));
  if (!file.startsWith(site + sep)) {
    res.writeHead(403).end();
    return;
  }
  if (!existsSync(file) || statSync(file).isDirectory()) {
    if (!vercel.rewrites.some((rule) => matches(rule, path))) {
      res.writeHead(404).end();
      return;
    }
    file = join(site, 'index.html');
  }
  const headers = vercel.headers
    .filter((rule) => matches(rule, path))
    .flatMap((rule) => rule.headers.map(({ key, value }) => [key.toLowerCase(), value]));
  res.writeHead(200, {
    'content-type': types[extname(file)] ?? 'application/octet-stream',
    ...Object.fromEntries(headers),
  });
  createReadStream(file).pipe(res);
}).listen(port, 'localhost', () => console.log(`MacroRunner web on http://localhost:${port}`));
