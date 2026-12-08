import assert from "node:assert/strict";
import { test } from "node:test";
import { importHtml } from "../import.ts";
import { exportHtml } from "../export.ts";
import { ops } from "../ops.ts";
import { caret } from "../path.ts";
import { queryAt, put } from "./query.ts";

const at = (html: string, offset: number, path = [0]) => queryAt(ops, importHtml(html), caret({ path, offset }), "@", 30);

test("a query is the words after the trigger, up to the caret", () => {
  assert.deepEqual(at("<p>hi @an there</p>", 6), { path: [0], from: 3, to: 6, query: "an" });
  assert.deepEqual(at("<p>@</p>", 1), { path: [0], from: 0, to: 1, query: "" });
  assert.deepEqual(at("<p><strong>x </strong>@bo</p>", 5), { path: [0], from: 2, to: 5, query: "bo" });
});

test("there is none inside a word, after a space, in code, or with a range selected", () => {
  assert.equal(at("<p>me@example</p>", 10), undefined);
  assert.equal(at("<p>@an na</p>", 6), undefined);
  assert.equal(at("<p>plain</p>", 5), undefined);
  assert.equal(at("<pre><code>@an</code></pre>", 3), undefined);
  assert.equal(at("<p><code>@an</code></p>", 3), undefined);
  assert.equal(queryAt(ops, importHtml("<p>@an</p>"), { anchor: { path: [0], offset: 0 }, focus: { path: [0], offset: 3 } }, "@", 30), undefined);
});

test("a query longer than the limit is not one", () => {
  assert.equal(queryAt(ops, importHtml("<p>@abcdef</p>"), caret({ path: [0], offset: 7 }), "@", 5), undefined);
});

test("a picture or a line break before the trigger counts as a space", () => {
  assert.deepEqual(at('<p>a<br>@b</p>', 4), { path: [0], from: 2, to: 4, query: "b" });
});

const insert = (html: string, offset: number, what: { text: string; href?: string }) => {
  const doc = importHtml(html);
  const found = queryAt(ops, doc, caret({ path: [0], offset }), "@", 30);
  assert.ok(found);
  const result = put(ops, doc, found, what);
  return { html: exportHtml(result.doc), offset: result.selection.focus.offset };
};

test("picking replaces the trigger and query, using the space that is already there", () => {
  assert.deepEqual(insert("<p>hi @an there</p>", 6, { text: "@Anna" }), { html: "<p>hi @Anna there</p>", offset: 9 });
});

test("with an address the words are a link, and the space after is not", () => {
  const done = insert("<p>@an</p>", 3, { text: "@Anna", href: "/people/anna" });
  assert.equal(done.html, '<p><a href="/people/anna">@Anna</a>&nbsp;</p>');
  assert.equal(done.offset, 6);
});

test("an address that is not allowed leaves plain words", () => {
  assert.match(insert("<p>@an</p>", 3, { text: "@Anna", href: "javascript:alert(1)" }).html, /^<p>@Anna&nbsp;<\/p>$/);
});
