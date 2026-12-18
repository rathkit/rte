// The soak test (roadmap 7.6, docs/LEAKS.md): one editor with the standard interface, used for a long time in Chromium. Each round
// types, presses Enter, formats, pastes, finds and replaces, edits a table and undoes back to the start (packages/rte-ui/demo/soak.html),
// so the document stays the same and memory has no reason to grow. The heap (after a forced collection) and the time of every action
// are sampled once a window; the test requires that the last window is no worse than the first.
//   RTE_PLAYWRIGHT=<node_modules> tools/soak/run.sh [--minutes 1] [--window 10] [--filler 60]
// --filler is the number of paragraphs after the first few blocks; 3000 makes a document that is drawn in groups.
// CI runs one minute; a long local run is --minutes 480. Every sample is printed as a line of JSON, so a long run can be plotted.
import { createRequire } from "node:module";
import { flat } from "./judge.mjs";

const base = process.argv[2];
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? Number(process.argv[i + 1]) : fallback; };
const minutes = arg("minutes", 1);
const windowSeconds = arg("window", 10);
const require = createRequire(`${process.env.RTE_PLAYWRIGHT}/`);
const { chromium } = require("playwright");

const browser = await chromium.launch();
const context = await browser.newContext();
await context.route("**/*", (route) => (/^(http:\/\/127\.0\.0\.1|data:|blob:|about:)/.test(route.request().url()) ? route.continue() : route.abort()));
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
await page.goto(new URL(`/ui/demo/soak.html?filler=${arg("filler", 60)}`, base).href);
await page.waitForFunction("window.__soakReady===true");
const client = await context.newCDPSession(page);
await client.send("HeapProfiler.enable");
const heap = async () => { await client.send("HeapProfiler.collectGarbage"); await client.send("HeapProfiler.collectGarbage"); return (await client.send("Runtime.getHeapUsage")).usedSize; };

// Warm-up: more rounds than it takes to fill the undo history (200 steps), so the baseline is a full one.
await page.evaluate(() => window.__soak.rounds(30));
const samples = [];
const end = Date.now() + minutes * 60_000;
let rounds = 0;
while (Date.now() < end) {
  const until = Date.now() + windowSeconds * 1000;
  const times = {};
  while (Date.now() < until) {
    const batch = await page.evaluate(() => window.__soak.rounds(5));
    rounds += 5;
    for (const [k, v] of Object.entries(batch)) (times[k] ??= []).push(...v);
  }
  const all = Object.values(times).flat().sort((a, b) => a - b);
  const sample = { at: samples.length, rounds, heapKB: Math.round((await heap()) / 1024), p50: all[Math.floor(all.length * 0.5)] ?? 0, p95: all[Math.floor(all.length * 0.95)] ?? 0, max: all.at(-1) ?? 0, actions: all.length };
  samples.push(sample);
  console.log(JSON.stringify(sample));
}
const verdict = flat(samples);
console.log(`soak: ${minutes} min, ${rounds} rounds, ${samples.length} windows; ${verdict.summary}`);
if (errors.length) console.log(`soak: page errors: ${JSON.stringify(errors.slice(0, 5))}`);
await browser.close();
process.exit(verdict.ok && errors.length === 0 ? 0 : 1);
