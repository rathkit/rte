import assert from "node:assert/strict";
import { test } from "node:test";
import { createEngine } from "./core.ts";
import { exportHtml } from "./export.ts";
import { importHtml } from "./import.ts";
import { exportMarkdown, parseMarkdown } from "./markdown/index.ts";
import type { Doc } from "./model.ts";
import { autoformat } from "./autoformat/plugin.ts";
import { find } from "./find/plugin.ts";
import { footnotes } from "./footnotes/plugin.ts";
import { images } from "./images/plugin.ts";
import { linking } from "./linking/plugin.ts";
import { lists } from "./lists/plugin.ts";
import { svg } from "./svg/plugin.ts";
import { tables } from "./tables/plugin.ts";
import { word } from "./word/plugin.ts";

// Loading, importing and writing must take time that grows in step with the document. Each step is timed at 2,500, 5,000, 10,000 and
// 20,000 blocks, the best of five runs; doubling the document may cost less than 3 times as much (twice is linear, four times is
// quadratic). The footnotes shape is the one that was quadratic: every note was looked up by scanning the list of notes.
const SIZES = [2500, 5000, 10000, 20000];
const RUNS = 5;
const LIMIT = 3;
// A step this short is noise, not growth: a doubling that adds under this many milliseconds passes whatever its ratio.
const NOISE_MS = 3;

const shapes: Record<string, (n: number) => string> = {
  paragraphs: (n) => Array.from({ length: n }, (_, i) => `<p>Paragraph ${i} has <strong>bold words</strong>, some <em>emphasis</em> and a <a href="https://example.com/${i}">link</a>.</p>`).join(""),
  "nested list": (n) => `<ul>${Array.from({ length: n }, (_, i) => `<li>Item ${i}<ul><li>Child ${i}<ol><li>Grandchild ${i}</li></ol></li></ul></li>`).join("")}</ul>`,
  table: (n) => `<table><tbody>${Array.from({ length: n }, (_, i) => `<tr><td>Row ${i}</td><td>b ${i}</td><td><strong>c</strong> ${i}</td></tr>`).join("")}</tbody></table>`,
  footnotes: (n) => Array.from({ length: n }, (_, i) => `<p>Paragraph ${i} with a note<sup data-note="n${i + 1}"></sup>.</p>`).join(""),
};

const best = (run: () => unknown): number => {
  let fastest = Infinity;
  for (let i = 0; i < RUNS; i++) {
    const start = performance.now();
    run();
    fastest = Math.min(fastest, performance.now() - start);
  }
  return fastest;
};

/**
 * Times what `prepare(size)` returns (it builds the input outside the clock) at every size, and checks each doubling. A machine that is busy
 * can make one size look slow, so a doubling that fails is measured again, up to twice, and each size keeps its best time of all runs:
 * a step that really is quadratic fails every time.
 */
function grows(what: string, prepare: (size: number) => () => unknown): void {
  const runs = SIZES.map((size) => prepare(size));
  const times = runs.map((run) => best(run));
  const slow = (): number[] => SIZES.flatMap((_, i) => (i > 0 && (times[i] as number) - (times[i - 1] as number) >= NOISE_MS && (times[i] as number) >= LIMIT * (times[i - 1] as number) ? [i] : []));
  for (let again = 0; again < 2 && slow().length > 0; again++) {
    for (const i of new Set(slow().flatMap((k) => [k - 1, k]))) times[i] = Math.min(times[i] as number, best(runs[i] as () => unknown));
  }
  const report = SIZES.map((size, i) => `${size}: ${times[i]?.toFixed(1)} ms`).join(", ");
  if (process.env.RTE_TIMES) console.log(`${what}: ${report}`);
  const [i] = slow();
  assert.ok(i === undefined, `${what}: doubling from ${SIZES[(i ?? 1) - 1]} to ${SIZES[i ?? 1]} cost ${(((times[i ?? 1] as number) / (times[(i ?? 1) - 1] as number))).toFixed(1)} times as much (${report})`);
}

const engineFor = (doc: Doc) => {
  const engine = createEngine({ platform: "other", onWarning: () => undefined });
  // The standard plugins (standard/index.ts pulls in the browser view, which Node cannot load).
  for (const plugin of [lists(), tables(), find(), autoformat(), footnotes(), linking(), word(), svg(), images({})]) engine.use(plugin);
  return { engine, doc };
};

for (const [shape, make] of Object.entries(shapes)) {
  test(`${shape}: importing HTML takes time in step with the size`, () => {
    grows(`importHtml of ${shape}`, (size) => { const html = make(size); return () => importHtml(html); });
  });

  test(`${shape}: setting the document with the standard plugins takes time in step with the size`, () => {
    grows(`setDocument of ${shape}`, (size) => { const doc = importHtml(make(size)); return () => engineFor(doc).engine.setDocument(doc); });
  });

  test(`${shape}: writing HTML and Markdown, and reading Markdown, take time in step with the size`, () => {
    const settled = (size: number): Doc => { const { engine, doc } = engineFor(importHtml(make(size))); engine.setDocument(doc); return engine.document; };
    // Each run writes blocks it has not written before (exportHtml remembers a block it has written), so the whole cost is timed.
    grows(`exportHtml of ${shape}`, (size) => { const doc = settled(size); return () => exportHtml({ ...doc, blocks: doc.blocks.map((block) => ({ ...block })) }); });
    grows(`exportMarkdown of ${shape}`, (size) => { const doc = settled(size); return () => exportMarkdown(doc); });
    grows(`parseMarkdown of ${shape}`, (size) => { const text = exportMarkdown(settled(size)); return () => parseMarkdown(text); });
  });
}
