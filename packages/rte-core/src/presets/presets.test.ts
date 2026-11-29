// Named block styles (roadmap 2.6): a class from the host's list is kept, anything else is dropped, on load and on paste; the command
// sets and clears it; a repair drops one an edit left on a block it does not fit.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createEngine } from "../core.ts";
import type { Warning } from "../index.ts";
import { splitBlock } from "../edit.ts";
import { exportHtml } from "../export.ts";
import { importHtml } from "../import.ts";
import { pasteBlocks } from "../paste.ts";
import { caret, type Selection } from "../path.ts";
import { lists } from "../lists/plugin.ts";
import { presets, type BlockStyle } from "./plugin.ts";

const STYLES: readonly BlockStyle[] = [
  { name: "lead", label: "Lead paragraph" },
  { name: "note", label: "Note", blocks: ["p", "h", "ul", "ol"] },
  { name: "data", label: "Data table", blocks: ["table"] },
  { name: "kicker", label: "Kicker", blocks: ["h2"] },
  { name: "term", label: "Term", inline: true },
];
const SOURCE = '<p class="x lead">a</p><h2 class="kicker">b</h2><h3 class="kicker note">c</h3><ul class="data"><li>d</li></ul><ol class="note"><li>e</li></ol><table class="data"><tr><td><p class="lead">f</p></td></tr></table><p class="evil" style="x">g</p>';

const make = (html: string, styles = STYLES, warnings: Warning[] = []) => {
  const e = createEngine({ platform: "other", onWarning: (w) => warnings.push(w) });
  e.use(lists());
  e.use(presets({ styles }));
  e.setDocument(importHtml(html, e.importOptions));
  return e;
};
const html = (e: ReturnType<typeof make>) => exportHtml(e.document);
const at = (path: number[], offset = 0): Selection => caret({ path, offset });

test("loading keeps a class the list allows for that kind of block, and drops every other", () => {
  const e = make(SOURCE);
  assert.equal(html(e), '<p class="lead">a</p><h2 class="kicker">b</h2><h3 class="note">c</h3><ul><li>d</li></ul><ol class="note"><li>e</li></ol><table class="data"><tbody><tr><td><p class="lead">f</p></td></tr></tbody></table><p>g</p>');
  // What is written reads back the same.
  assert.equal(exportHtml(importHtml(html(e), e.importOptions)), html(e));
  // A styled paragraph holding only a captioned image is written as a figure, and reads back with its style.
  const figure = '<figure class="lead"><img src="https://x.test/a.png"><figcaption>cap</figcaption></figure>';
  assert.equal(exportHtml(importHtml(figure, e.importOptions)), figure);
});

test("without the plugin no class is kept; pasting goes through the same list", () => {
  assert.equal(exportHtml(importHtml('<p class="lead">a</p>')), "<p>a</p>");
  const e = make("<p></p>");
  assert.equal(exportHtml({ blocks: pasteBlocks({ html: '<p class="lead other">a</p><p class="nope">b</p>' }, [], e.importOptions) }), '<p class="lead">a</p><p>b</p>');
});

test("a name that is not a plain class name, or one listed twice, is left out with a warning", () => {
  const warnings: Warning[] = [];
  const e = make('<p class="ok">a</p><p class="a&quot;b">b</p>', [{ name: "ok", label: "OK" }, { name: 'a"b', label: "Bad" }, { name: "ok", label: "Again" }, { name: "1x", label: "Digit" }], warnings);
  assert.equal(html(e), '<p class="ok">a</p><p>b</p>');
  assert.equal(warnings.filter((w) => w.code === "plugin-message").length, 3);
});

test("style.block sets the style on the innermost block it fits, toggles it off, and empty clears it", () => {
  const e = make("<p>a</p><table><tr><td>t</td></tr></table><ul><li>x</li><li>y</li></ul>");
  e.setSelection(at([0], 0));
  assert.equal(e.commands.state("style.block").value, "");
  e.commands.run("style.block", "lead");
  assert.equal(html(e).slice(0, 22), '<p class="lead">a</p><');
  assert.equal(e.commands.state("style.block").value, "lead");
  e.commands.run("style.block", "lead");
  assert.match(html(e), /^<p>a<\/p>/, "the same style again takes it away");
  // In a cell, a table style goes on the table and a paragraph style on the paragraph in the cell.
  e.setSelection(at([1, 0, 0, 0], 0));
  e.commands.run("style.block", "data");
  e.commands.run("style.block", "lead");
  assert.match(html(e), /<table class="data"><tbody><tr><td><p class="lead">t<\/p><\/td>/);
  // In a list item, a list style goes on the list.
  e.setSelection(at([2, 1], 0));
  e.commands.run("style.block", "note");
  assert.match(html(e), /<ul class="note"><li>x<\/li><li>y<\/li><\/ul>$/);
  e.commands.run("style.block", "");
  assert.match(html(e), /<ul><li>x<\/li>/);
  // A style that fits nothing here, or that is not in the list, changes nothing.
  e.setSelection(at([0], 0));
  const before = html(e);
  assert.equal(e.commands.run("style.block", "kicker"), false);
  assert.equal(e.commands.run("style.block", "nope"), false);
  assert.equal(html(e), before);
});

test("a selection across paragraphs styles each; one undo step", () => {
  const e = make("<p>a</p><p>b</p><h2>c</h2>");
  e.setSelection({ anchor: { path: [0], offset: 0 }, focus: { path: [2], offset: 1 } });
  e.commands.run("style.block", "note");
  assert.equal(html(e), '<p class="note">a</p><p class="note">b</p><h2 class="note">c</h2>');
  e.undo();
  assert.equal(html(e), "<p>a</p><p>b</p><h2>c</h2>");
});

test("Enter keeps the style on the new paragraph; a block made into a kind the style does not fit loses it", () => {
  const e = make('<p class="lead">ab</p>');
  e.setSelection(at([0], 1));
  e.apply("enter", (d, s) => splitBlock(d, s));
  assert.equal(html(e), '<p class="lead">a</p><p class="lead">b</p>');
  e.commands.run("block.heading", 1);
  assert.equal(html(e), '<p class="lead">a</p><h1>b</h1>');
});

test("inline styles: a listed class on a span is kept as a mark, written back, set and cleared on selected text", () => {
  const e = make('<p>a <span class="term x">word</span> <span class="lead">b</span> <span class="nope">c</span></p>');
  assert.equal(html(e), '<p>a <span class="term">word</span> b c</p>', "a block style is not an inline style, and an unlisted class goes");
  assert.equal(exportHtml(importHtml(html(e), e.importOptions)), html(e));
  // Pasted text goes through the same list.
  assert.equal(exportHtml({ blocks: pasteBlocks({ html: '<p><span class="term">t</span><span class="evil">e</span></p>' }, [], e.importOptions) }), '<p><span class="term">t</span>e</p>');
  e.setSelection({ anchor: { path: [0], offset: 0 }, focus: { path: [0], offset: 1 } });
  assert.equal(e.commands.state("style.inline").enabled, true);
  e.commands.run("style.inline", "term");
  assert.equal(html(e), '<p><span class="term">a</span> <span class="term">word</span> b c</p>');
  assert.equal(e.commands.state("style.inline").value, "term");
  e.commands.run("style.inline", "term");
  assert.equal(html(e), '<p>a <span class="term">word</span> b c</p>', "the same style again takes it away");
  // A block style name is not an inline style, and a collapsed selection is off.
  assert.equal(e.commands.run("style.inline", "lead"), false);
  e.setSelection(at([0], 3));
  assert.equal(e.commands.state("style.inline").enabled, false);
  // Clear formatting takes an inline style away too.
  e.setSelection({ anchor: { path: [0], offset: 0 }, focus: { path: [0], offset: 6 } });
  e.commands.run("format.clear");
  assert.equal(html(e), "<p>a word b c</p>");
});

test("the menu lists the styles, then a way to clear one", () => {
  const e = make("<p>a</p>");
  const menu = e.ui.items("toolbar.main").find((i) => i.id === "block-style");
  assert.ok(menu && menu.kind === "menu");
  assert.deepEqual(menu.items.map((i) => i.id), ["block-style-lead", "block-style-note", "block-style-data", "block-style-kicker", "block-style-none", "style-sep", "inline-style-term", "inline-style-none"]);
});
