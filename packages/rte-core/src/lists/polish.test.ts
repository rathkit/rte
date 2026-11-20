// List polish (roadmap 2.10): leaving an item from an empty last child, and lists inside quotes and table cells.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createEngine } from "../core.ts";
import { caret, deleteBackward, splitBlock } from "../edit.ts";
import { exportHtml } from "../export.ts";
import { importHtml } from "../import.ts";
import type { Doc } from "../model.ts";
import type { EditResult, Selection } from "../path.ts";
import { definitionBehavior } from "./definitions.ts";
import { indentItems, listBehavior, outdentItems, toggleList } from "./lists.ts";
import { lists } from "./plugin.ts";

const behaviors = { li: listBehavior, dt: definitionBehavior, dd: definitionBehavior };
const at = (path: number[], offset = 0): Selection => caret({ path, offset });
const html = (r: EditResult): string => exportHtml(r.doc);
const enter = (source: string, path: number[], offset = 0): EditResult => splitBlock(importHtml(source), at(path, offset), behaviors);
const backspace = (source: string, path: number[], offset = 0): EditResult => deleteBackward(importHtml(source), at(path, offset), behaviors);

// ---- Enter on an empty last child -------------------------------------------------------------------------

test("Enter in an empty paragraph that ends an item leaves the item: the paragraph goes and a new item follows", () => {
  const r = enter("<ul><li>a<pre>code</pre><p></p></li><li>b</li></ul>", [0, 0, 1]);
  assert.equal(html(r), "<ul><li>a<pre>code</pre></li><li></li><li>b</li></ul>");
  assert.deepEqual(r.selection.focus, { path: [0, 1], offset: 0 });
  // Typing goes into the new item.
  const again = splitBlock(r.doc, r.selection, behaviors);
  assert.equal(html(again), "<ul><li>a<pre>code</pre></li></ul><p></p><ul><li>b</li></ul>", "a second Enter on the empty item leaves the list, as for any empty item");
});

test("the same after a nested list, in a nested item, and in a task (the new item is a task, not done)", () => {
  assert.equal(html(enter("<ul><li>a<ul><li>x</li></ul><p></p></li></ul>", [0, 0, 1])), "<ul><li>a<ul><li>x</li></ul></li><li></li></ul>");
  const nested = enter("<ul><li>a<ul><li>x<pre>c</pre><p></p></li></ul></li></ul>", [0, 0, 0, 0, 1]);
  assert.equal(html(nested), "<ul><li>a<ul><li>x<pre>c</pre></li><li></li></ul></li></ul>");
  assert.deepEqual(nested.selection.focus, { path: [0, 0, 0, 1], offset: 0 });
  assert.equal(
    html(enter('<ul><li style="list-style-type: none;"><input type="checkbox" disabled checked> a<pre>c</pre><p></p></li></ul>', [0, 0, 1])),
    '<ul><li style="list-style-type: none;"><input type="checkbox" disabled checked> a<pre>c</pre></li><li style="list-style-type: none;"><input type="checkbox" disabled> </li></ul>',
  );
});

test("an empty child paragraph that is not the last, or one with text, still splits as a paragraph", () => {
  assert.equal(html(enter("<ul><li>a<pre>c</pre><p></p><pre>d</pre></li></ul>", [0, 0, 1])), "<ul><li>a<pre>c</pre><p></p><p></p><pre>d</pre></li></ul>");
  assert.equal(html(enter("<ul><li>a<pre>c</pre><p>x</p></li></ul>", [0, 0, 1], 1)), "<ul><li>a<pre>c</pre><p>x</p><p></p></li></ul>");
  // An empty paragraph in a quote that ends an item leaves the quote first, as it does anywhere.
  assert.equal(html(enter("<ul><li>a<blockquote><p>q</p><p></p></blockquote></li></ul>", [0, 0, 0, 1])), "<ul><li>a<blockquote><p>q</p></blockquote><p></p></li></ul>");
});

test("Enter in an empty last paragraph of an item's text drops that paragraph and starts a new item", () => {
  const r = enter("<ul><li><p>a</p><p></p></li><li>b</li></ul>", [0, 0], 2);
  assert.equal(html(r), "<ul><li>a</li><li></li><li>b</li></ul>");
  assert.deepEqual(r.selection.focus, { path: [0, 1], offset: 0 });
  // At the start of a later paragraph with text, that paragraph becomes the new item, and no empty paragraph is left behind.
  assert.equal(html(enter("<ul><li><p>a</p><p>b</p></li></ul>", [0, 0], 2)), "<ul><li>a</li><li>b</li></ul>");
  // In the middle of a paragraph the item splits there, and the earlier paragraphs stay paragraphs.
  assert.equal(html(enter("<ul><li><p>a</p><p>bc</p></li></ul>", [0, 0], 3)), "<ul><li><p>a</p><p>b</p></li><li>c</li></ul>");
});

// ---- lists inside quotes and table cells ------------------------------------------------------------------

const CELL = (inner: string): string => `<table><tbody><tr><td>${inner}</td></tr></tbody></table>`;
const sel = (path: number[]): Selection => at(path);
const doc = (source: string): Doc => importHtml(source);

test("in a quote: toggle, Enter, Enter on an empty item, Backspace, Tab and Shift+Tab", () => {
  assert.equal(html(toggleList(doc("<blockquote><p>a</p></blockquote>"), sel([0, 0]), "ol")), "<blockquote><ol><li>a</li></ol></blockquote>");
  assert.equal(html(enter("<blockquote><ul><li>a</li></ul></blockquote>", [0, 0, 0], 1)), "<blockquote><ul><li>a</li><li></li></ul></blockquote>");
  const out = enter("<blockquote><ul><li>a</li><li></li></ul></blockquote>", [0, 0, 1]);
  assert.equal(html(out), "<blockquote><ul><li>a</li></ul><p></p></blockquote>", "the empty item becomes a paragraph, still in the quote");
  assert.equal(html(backspace("<blockquote><ul><li>a</li><li>b</li></ul></blockquote>", [0, 0, 1])), "<blockquote><ul><li>ab</li></ul></blockquote>");
  assert.equal(html(backspace("<blockquote><ul><li>a</li><li>b</li></ul></blockquote>", [0, 0, 0])), "<blockquote><p>a</p><ul><li>b</li></ul></blockquote>");
  assert.equal(html(indentItems(doc("<blockquote><ul><li>a</li><li>b</li></ul></blockquote>"), sel([0, 0, 1]))), "<blockquote><ul><li>a<ul><li>b</li></ul></li></ul></blockquote>");
  assert.equal(html(outdentItems(doc("<blockquote><ul><li>a</li><li>b</li></ul></blockquote>"), sel([0, 0, 1]))), "<blockquote><ul><li>a</li></ul><p>b</p></blockquote>");
});

test("in a table cell: toggle, Enter, Enter on an empty item, Backspace, Tab and Shift+Tab stay inside the cell", () => {
  assert.equal(html(toggleList(doc(CELL("<p>a</p>")), sel([0, 0, 0, 0]), "ul")), CELL("<ul><li>a</li></ul>"));
  assert.equal(html(enter(CELL("<ul><li>a</li></ul>"), [0, 0, 0, 0, 0], 1)), CELL("<ul><li>a</li><li></li></ul>"));
  assert.equal(html(enter(CELL("<ul><li>a</li><li></li></ul>"), [0, 0, 0, 0, 1])), CELL("<ul><li>a</li></ul><p></p>"));
  assert.equal(html(backspace(CELL("<ul><li>a</li><li>b</li></ul>"), [0, 0, 0, 0, 0])), CELL("<p>a</p><ul><li>b</li></ul>"));
  assert.equal(html(indentItems(doc(CELL("<ul><li>a</li><li>b</li></ul>")), sel([0, 0, 0, 0, 1]))), CELL("<ul><li>a<ul><li>b</li></ul></li></ul>"));
  assert.equal(html(outdentItems(doc(CELL("<ul><li>a</li><li>b</li></ul>")), sel([0, 0, 0, 0, 1]))), CELL("<ul><li>a</li></ul><p>b</p>"));
  // The new rule for an empty last child holds in a cell too.
  assert.equal(html(enter(CELL("<ul><li>a<pre>c</pre><p></p></li></ul>"), [0, 0, 0, 0, 0, 1])), CELL("<ul><li>a<pre>c</pre></li><li></li></ul>"));
});

test("the keys in a cell: Tab in a list item indents it (the list takes Tab before the table), Mod-Enter ticks a task", () => {
  const e = createEngine({ doc: importHtml(CELL("<ul><li>a</li><li>b</li></ul>")), platform: "other", onWarning: (w) => { throw new Error(w.message); } });
  e.use(lists());
  // The tables plugin is not needed for this: without it Tab in a list item still belongs to the list.
  e.setSelection(sel([0, 0, 0, 0, 1]));
  assert.equal(e.handleKey({ key: "Tab", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false }), true);
  assert.equal(exportHtml(e.document), CELL("<ul><li>a<ul><li>b</li></ul></li></ul>"));
  e.commands.run("list.checklist");
  e.handleKey({ key: "Enter", ctrlKey: true, metaKey: false, shiftKey: false, altKey: false });
  assert.match(exportHtml(e.document), /<li style="list-style-type: none;"><input type="checkbox" disabled checked> b<\/li>/);
});

test("the keys in a quote: Mod-Enter ticks and unticks a task", () => {
  const e = createEngine({ doc: importHtml('<blockquote><ul><li style="list-style-type: none;"><input type="checkbox" disabled> a</li></ul></blockquote>'), platform: "other" });
  e.use(lists());
  e.setSelection(sel([0, 0, 0]));
  e.handleKey({ key: "Enter", ctrlKey: true, metaKey: false, shiftKey: false, altKey: false });
  assert.match(exportHtml(e.document), /disabled checked> a/);
  e.handleKey({ key: "Enter", ctrlKey: true, metaKey: false, shiftKey: false, altKey: false });
  assert.doesNotMatch(exportHtml(e.document), /checked> a/);
});
