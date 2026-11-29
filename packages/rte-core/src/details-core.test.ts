import assert from "node:assert/strict";
import { test } from "node:test";
import { toggleQuote } from "./blocks.ts";
import { extractSelection } from "./edit.ts";
import { exportHtml } from "./export.ts";
import { importHtml, importText } from "./import.ts";
import type { Quote } from "./model.ts";
import { caret } from "./path.ts";

test("a details element reads as a collapsible section whose first paragraph is its summary, and writes back the same", () => {
  const html = '<details open><summary>More <strong>info</strong></summary><p>Body</p><ul><li>x</li></ul></details><details><summary>Closed</summary><p>B</p></details>';
  const doc = importHtml(html);
  const [a, b] = doc.blocks as Quote[];
  assert.equal(a?.details, "open");
  assert.equal(b?.details, "closed");
  assert.deepEqual(a?.blocks.map((x) => x.type), ["p", "p", "ul"]);
  assert.equal(exportHtml(doc), html);
  assert.deepEqual(importHtml(exportHtml(doc)), doc);
});

test("a section with no summary gets an empty one; blocks inside a summary become its text", () => {
  const doc = importHtml("<details><p>only body</p></details><details><summary><h3>Title</h3></summary>x</details>");
  assert.equal(exportHtml(doc), "<details><summary></summary><p>only body</p></details><details><summary>Title</summary><p>x</p></details>");
});

test("a paragraph is closed by details, so markup without end tags reads as it would in a browser", () => {
  assert.equal(exportHtml(importHtml("<p>one<details><summary>s</summary>b</details>")), "<p>one</p><details><summary>s</summary><p>b</p></details>");
});

test("attributes and handlers on details and summary are not kept, and a stray summary only groups", () => {
  const doc = importHtml('<details open ontoggle="alert(1)" class="x" style="color:red"><summary onclick="alert(1)">S</summary>b</details><summary>stray</summary><p>after</p>');
  assert.equal(exportHtml(doc), "<details open><summary>S</summary><p>b</p></details><p>stray</p><p>after</p>");
});

test("sections nest, as quotes do", () => {
  const html = "<details><summary>a</summary><details open><summary>b</summary><p>c</p></details></details>";
  assert.equal(exportHtml(importHtml(html)), html);
});

test("the quote toggle inside a section makes a quote inside it, not one that splits the section", () => {
  const doc = importHtml("<details open><summary>s</summary><p>a</p><p>b</p></details>");
  const next = toggleQuote(doc, caret({ path: [0, 1], offset: 0 })).doc;
  assert.equal(exportHtml(next), "<details open><summary>s</summary><blockquote><p>a</p></blockquote><p>b</p></details>");
});

test("copying from a section keeps it a section only with its summary and more; a word from it comes out plain", () => {
  const doc = importHtml("<details open><summary>Sum</summary><p>body text</p><p>two</p></details>");
  const copy = (a: [number[], number], f: [number[], number]) => exportHtml({ blocks: extractSelection(doc, { anchor: { path: a[0], offset: a[1] }, focus: { path: f[0], offset: f[1] } }) });
  assert.equal(copy([[0, 1], 0], [[0, 1], 4]), "<p>body</p>");
  assert.equal(copy([[0, 0], 0], [[0, 0], 3]), "<p>Sum</p>");
  assert.equal(copy([[0, 1], 0], [[0, 2], 3]), "<p>body text</p><p>two</p>");
  assert.equal(copy([[0, 0], 1], [[0, 1], 4]), "<details open><summary>um</summary><p>body</p></details>");
  // Quotes are as before.
  const quote = importHtml("<blockquote><p>a b</p></blockquote>");
  assert.equal(exportHtml({ blocks: extractSelection(quote, { anchor: { path: [0, 0], offset: 0 }, focus: { path: [0, 0], offset: 1 } }) }), "<blockquote><p>a</p></blockquote>");
});

test("plain text never makes a section", () => {
  assert.equal(importText("<details><summary>x</summary></details>")[0]?.type, "p");
});
