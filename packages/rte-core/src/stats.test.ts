import assert from "node:assert/strict";
import { test } from "node:test";
import { countDocument, countSelection, countText } from "./stats.ts";
import { importHtml } from "./import.ts";

test("words are runs of letters and digits, with apostrophes and hyphens inside a word kept in it", () => {
  assert.equal(countText("Hello, world!").words, 2);
  assert.equal(countText("don’t well-known 3.14 e-mail").words, 5, "don’t, well-known, 3, 14, e-mail");
  assert.equal(countText("日本語 テスト").words, 2, "runs of letters of any script");
  assert.equal(countText("  \n ").words, 0);
  assert.equal(countText("naïve café").words, 2, "accents are part of the word");
});

test("characters include spaces but not the ends, line breaks or images", () => {
  assert.equal(countText("ab cd").characters, 5);
  assert.equal(countText("  ab  ").characters, 2);
  assert.equal(countText("a￼b").characters, 2);
});

test("the document counts each paragraph, list item and cell as its own run, so neighbors never fuse into one word", () => {
  const doc = importHtml("<p>one two</p><ul><li>three</li></ul><table><tbody><tr><td>four</td><td>five</td></tr></tbody></table><p></p>");
  assert.deepEqual(countDocument(doc), { words: 5, characters: 7 + 5 + 4 + 4 });
});

test("a selection counts only what is selected", () => {
  const doc = importHtml("<p>one two three</p>");
  assert.deepEqual(countSelection(doc, { anchor: { path: [0], offset: 4 }, focus: { path: [0], offset: 13 } }), { words: 2, characters: 9 });
  assert.equal(countSelection(doc, { anchor: { path: [0], offset: 4 }, focus: { path: [0], offset: 4 } }).words, 0);
});

test("counting a long run of spaces takes linear time", () => {
  const started = Date.now();
  assert.deepEqual(countText(`${" ".repeat(300_000)}x`), { words: 1, characters: 1 });
  assert.ok(Date.now() - started < 2000);
});

test("counting after an edit counts only the blocks the edit made, and gives what counting afresh gives", () => {
  const html = Array.from({ length: 20000 }, (_, i) => `<p>Paragraph ${i} has <strong>bold words</strong>, some <em>emphasis</em> and a <a href="https://example.com/${i}">link</a>.</p>`).join("") + "<ul><li>one two<ul><li>three</li></ul></li></ul><table><tr><td>a b</td><td>c</td></tr></table>";
  const fresh = (doc: ReturnType<typeof importHtml>) => countDocument({ ...doc, blocks: doc.blocks.map((block) => ({ ...block })) });
  const doc = importHtml(html);
  const time = (run: () => unknown): number => { const start = performance.now(); run(); return performance.now() - start; };
  // Counted afresh, every block is a new object, so none is remembered.
  const cold = Math.min(...[1, 2, 3].map(() => time(() => fresh(doc))));
  assert.deepEqual(countDocument(doc), fresh(doc));
  const edited = { ...doc, blocks: doc.blocks.map((block, i) => (i === 10000 ? importHtml("<p>changed words here</p>").blocks[0] as typeof block : block)) };
  const warm = Math.min(...[1, 2, 3].map(() => time(() => countDocument(edited))));
  assert.deepEqual(countDocument(edited), fresh(edited));
  assert.ok(warm * 4 <= cold, `counting after an edit took ${warm.toFixed(1)} ms, afresh ${cold.toFixed(1)} ms`);
});
