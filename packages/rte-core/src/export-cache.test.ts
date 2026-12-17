import assert from "node:assert/strict";
import { test } from "node:test";
import { exportHtml } from "./export.ts";
import { importHtml } from "./import.ts";

// exportHtml remembers what it wrote for each block; what it writes must be the same as writing every block afresh.

const image = '<p><img src="https://example.com/a.png" alt="a"></p>';

test("a block is written the same the second time", () => {
  const doc = importHtml(`<p>one</p>${image}<h2>two</h2><ul><li>a</li></ul>`);
  assert.equal(exportHtml(doc), exportHtml(doc));
  assert.equal(exportHtml(doc), exportHtml(importHtml(`<p>one</p>${image}<h2>two</h2><ul><li>a</li></ul>`)));
});

test("a block is written as the options of that call say, not as the call before it did", () => {
  const doc = importHtml(image);
  const plain = exportHtml(doc);
  const lazy = exportHtml(doc, "", { lazyImages: true });
  const fluid = exportHtml(doc, "", { fluidImages: true });
  assert.match(lazy, /loading="lazy"/);
  assert.match(fluid, /max-width: 100%/);
  assert.doesNotMatch(plain, /loading=|max-width/);
  assert.equal(exportHtml(doc), plain);
  assert.equal(exportHtml(doc, "", { lazyImages: true }), lazy);
  assert.equal(exportHtml(doc, "", { fluidImages: true }), fluid);
  assert.equal(exportHtml(doc, "", { lazyImages: true, fluidImages: true }), exportHtml(doc, "", { lazyImages: true, fluidImages: true }));
  assert.match(exportHtml(doc, "", { lazyImages: true, fluidImages: true }), /loading="lazy".*max-width: 100%/);
});

test("a reference is numbered by its place in the document, even when its block was written before", () => {
  const second = importHtml('<p>b<sup data-note="y"></sup></p>');
  const first = importHtml('<p>a<sup data-note="x"></sup></p>');
  const [only] = second.blocks;
  const [before] = first.blocks;
  assert.ok(only && before);
  const alone = exportHtml({ ...second, blocks: [only] });
  assert.match(alone, />1<\/a>/);
  const both = exportHtml({ ...second, blocks: [before, only] });
  assert.match(both, /fnref-x[^>]*>1<\/a>.*fnref-y[^>]*>2<\/a>/);
  assert.equal(exportHtml({ ...second, blocks: [only] }), alone);
});

test("an inline document is written inline whatever was written before", () => {
  const doc = importHtml("<p>one</p>");
  assert.equal(exportHtml(doc), "<p>one</p>");
  assert.equal(exportHtml(doc, "", { inline: true }), "one");
  assert.equal(exportHtml(doc), "<p>one</p>");
});
