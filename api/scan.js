// POST /api/scan: the web build's AI scan (docs/WEB_VERCEL.md). The logic
// lives in web_relay/relay.js, where node --test checks it.
import { readFileSync } from 'node:fs';

import Anthropic from '@anthropic-ai/sdk';

import { foodIndexFrom } from '../web_relay/food_files.js';
import { handleScan, loadSpec } from '../web_relay/relay.js';

// The same files the app reads; vercel.json bundles them with the function.
const spec = loadSpec(
  readFileSync(new URL('../assets/models/online_classes.json', import.meta.url), 'utf8'),
  readFileSync(new URL('../assets/models/detector_classes.txt', import.meta.url), 'utf8'),
);

const foods = foodIndexFrom(new URL('../', import.meta.url));

export default {
  fetch(request) {
    return handleScan(request, {
      env: process.env,
      spec,
      foods,
      fetch,
      Anthropic,
      now: () => new Date(),
    });
  },
};
