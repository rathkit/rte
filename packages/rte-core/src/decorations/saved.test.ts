import assert from "node:assert/strict";
import { test } from "node:test";
import { exportHtml } from "../export.ts";
import { importHtml } from "../import.ts";
import { inlineText, type Doc, type Table } from "../model.ts";
import { containerPaths, getContent, pathKey, type Pos } from "../path.ts";
import type { Span } from "./map.ts";
import { findSpan, saveSpan } from "./saved.ts";

const reload = (doc: Doc): Doc => importHtml(exportHtml(doc));
const at = (path: number[], offset: number): Pos => ({ path, offset });
const span = (path: number[], from: number, to: number): Span => ({ from: at(path, from), to: at(path, to) });
function words(doc: Doc, found: Span | null): string | null {
  if (!found) return null;
  const paths = containerPaths(doc);
  const first = paths.findIndex((p) => pathKey(p) === pathKey(found.from.path));
  const last = paths.findIndex((p) => pathKey(p) === pathKey(found.to.path));
  return paths.slice(first, last + 1).map((path, i) => {
    const text = inlineText(getContent(doc, path));
    return text.slice(i === 0 ? found.from.offset : 0, i === last - first ? found.to.offset : text.length);
  }).join("|");
}
/** Saves in one document and looks in another. */
const carry = (from: Doc, held: Span, to: Doc = reload(from)) => {
  const found = findSpan(to, JSON.parse(JSON.stringify(saveSpan(from, held))));
  return { found, words: words(to, found) };
};

test("unchanged content is found at the same positions", () => {
  const doc = importHtml("<p>one two three</p>");
  assert.deepEqual(carry(doc, span([0], 4, 7)).found, span([0], 4, 7));
});

test("saved data holds the words and up to 32 characters either side", () => {
  const doc = importHtml(`<p>${"a".repeat(40)}word${"b".repeat(40)}</p>`);
  const saved = saveSpan(doc, span([0], 40, 44));
  assert.deepEqual(saved, { v: 1, from: at([0], 40), to: at([0], 44), text: "word", before: "a".repeat(32), after: "b".repeat(32) });
});

test("a trailing space that export trims does not lose it", () => {
  const doc: Doc = { ...importHtml(""), blocks: [{ type: "p", content: [{ type: "text", text: "a word ", marks: [] }] }] };
  assert.equal(carry(doc, span([0], 2, 7)).words, "word");
});

test("an empty paragraph in a cell that export drops, before it or inside it, does not lose it", () => {
  const table = importHtml("<table><tbody><tr><td><p>x</p></td><td><p>first</p><p>second</p></td></tr></tbody></table>").blocks[0] as Table;
  const empty = { type: "p", content: [] } as const;
  const row = table.rows[0] as Table["rows"][number];
  const cell = row[1] as Table["rows"][number][number];
  const [first, second] = cell.blocks;
  const doc: Doc = { ...importHtml(""), blocks: [{ ...table, rows: [[row[0]!, { ...cell, blocks: [empty, first!, empty, second!] }]] }] };
  assert.equal(carry(doc, span([0, 0, 1, 3], 0, 6)).words, "second");
  assert.equal(carry(doc, { from: at([0, 0, 1, 1], 0), to: at([0, 0, 1, 3], 6) }).words, "first|second");
});

test("of two occurrences it takes the one with the saved surroundings, wherever it moved", () => {
  const doc = importHtml("<p>the red cat sat down</p><p>a big cat ran off</p>");
  const to = importHtml("<p>added above</p><p>the red cat sat down</p><p>a big cat ran off</p>");
  assert.deepEqual(carry(doc, span([1], 6, 9), to).found, span([2], 6, 9));
});

test("with identical surroundings it takes the one nearest the saved place", () => {
  const same = "<p>nothing to tell these apart at all</p>";
  const doc = importHtml(same.repeat(6));
  assert.deepEqual(carry(doc, span([3], 11, 15)).found, span([3], 11, 15));
});

test("words that are gone are not found, nor are the same words somewhere unrelated", () => {
  const doc = importHtml("<p>please check this figure before Friday</p>");
  assert.equal(carry(doc, span([0], 18, 24), importHtml("<p>please check this number before Friday</p>")).found, null);
  assert.equal(carry(doc, span([0], 18, 24), importHtml("<p>Another page. A figure of speech.</p>")).found, null);
});

test("a highlight over the whole document is found in it", () => {
  const doc = importHtml("<p>all of it</p>");
  assert.equal(carry(doc, span([0], 0, 9)).words, "all of it");
});

test("anything that is not saved data is not found", () => {
  const doc = importHtml("<p>text</p>");
  const good = saveSpan(doc, span([0], 0, 4));
  for (const bad of [null, undefined, 5, "text", {}, { ...good, v: 2 }, { ...good, text: 4 }, { ...good, text: "   " }, { ...good, from: null }, { ...good, from: { path: "0", offset: 0 } }]) {
    assert.equal(findSpan(doc, bad), null, JSON.stringify(bad));
  }
});

test("words still at the saved place are found even when the text on both sides was rewritten", () => {
  const doc = importHtml("<p>Intro line here</p><p>two three four</p>");
  const to = importHtml("<p>Something else entirely</p><p>two apples and pears</p>");
  assert.deepEqual(carry(doc, span([1], 0, 3), to).found, span([1], 0, 3));
});

test("saving and finding many highlights in a long document is quick", () => {
  const doc = importHtml(Array.from({ length: 5000 }, (_, i) => `<p>Paragraph ${i} has some words in it, about ninety characters in all, to be long.</p>`).join(""));
  const start = performance.now();
  const saved = Array.from({ length: 200 }, (_, i) => saveSpan(doc, span([i * 25], 0, 12)));
  for (const one of saved) assert.ok(findSpan(doc, one));
  // Generous for a slow shared machine; reading the whole document for each call took minutes.
  assert.ok(performance.now() - start < 5000, `${Math.round(performance.now() - start)} ms`);
});
