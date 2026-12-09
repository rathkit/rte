import assert from "node:assert/strict";
import { test } from "node:test";
import { createEngine } from "../core.ts";
import { insertBlocks, insertText, splitBlock } from "../edit.ts";
import type { Engine } from "../engine.ts";
import { exportHtml } from "../export.ts";
import { importHtml } from "../import.ts";
import { hasContainer } from "../path.ts";
import { lists } from "../lists/index.ts";
import { caret } from "../path.ts";
import { detailsEngine } from "./plugin.ts";

const make = (html: string): Engine => {
  const e = createEngine({ doc: importHtml(html), platform: "other", onWarning: () => undefined });
  e.use(lists());
  e.use(detailsEngine());
  return e;
};
const out = (e: Engine) => exportHtml(e.document);
const key = (e: Engine, k: string, mods: { alt?: boolean } = {}): boolean => e.handleKey({ key: k, shiftKey: false, ctrlKey: false, metaKey: false, altKey: !!mods.alt });
const type = (e: Engine, text: string) => e.apply("type", (d, s) => insertText(d, s, text, []));

test("block.details puts the selected blocks in an open section with the caret in an empty summary, and takes it away again", () => {
  const e = make("<p>one</p><p>two</p><p>three</p>");
  e.setSelection({ anchor: { path: [0], offset: 1 }, focus: { path: [1], offset: 1 } });
  assert.equal(e.commands.state("block.details").active, false);
  assert.equal(e.commands.run("block.details"), true);
  assert.equal(out(e), "<details open><summary></summary><p>one</p><p>two</p></details><p>three</p>");
  assert.deepEqual(e.selection.focus, { path: [0, 0], offset: 0 });
  type(e, "More");
  assert.equal(e.commands.state("block.details").active, true);
  assert.equal(e.commands.run("block.details"), true);
  assert.equal(out(e), "<p>More</p><p>one</p><p>two</p><p>three</p>");
  e.undo();
  e.undo();
  assert.equal(out(e), "<details open><summary></summary><p>one</p><p>two</p></details><p>three</p>");
});

test("the command with the caret in a section takes that section away", () => {
  const e = make("<details open><summary>s</summary><p>a</p></details>");
  e.setSelection(caret({ path: [0, 1], offset: 0 }));
  assert.equal(e.commands.run("block.details"), true);
  assert.equal(out(e), "<p>s</p><p>a</p>");
});

test("details.toggle opens and closes the section round the caret as one undo step; closing moves the caret to the summary", () => {
  const e = make("<details open><summary>S</summary><p>body</p></details>");
  e.setSelection(caret({ path: [0, 1], offset: 2 }));
  assert.deepEqual(e.commands.state("details.toggle"), { enabled: true, active: true, value: true });
  assert.equal(key(e, "Enter", { alt: true }), true);
  assert.equal(out(e), "<details><summary>S</summary><p>body</p></details>");
  assert.deepEqual(e.selection.focus, { path: [0, 0], offset: 0 });
  assert.equal(e.commands.run("details.toggle", { path: [0], open: true }), true);
  assert.equal(out(e), "<details open><summary>S</summary><p>body</p></details>");
  assert.equal(e.commands.run("details.toggle", { path: [0], open: true }), false);
  e.undo();
  assert.equal(out(e), "<details><summary>S</summary><p>body</p></details>");
  e.setSelection(caret({ path: [1], offset: 0 }));
});

test("Enter at the end of a closed summary opens the section and starts its content; in an open one it is an ordinary Enter", () => {
  const e = make("<details><summary>Sum</summary><p>body</p></details>");
  e.setSelection(caret({ path: [0, 0], offset: 3 }));
  assert.equal(key(e, "Enter"), true);
  assert.equal(out(e), "<details open><summary>Sum</summary><p></p><p>body</p></details>");
  assert.deepEqual(e.selection.focus, { path: [0, 1], offset: 0 });
  e.setSelection(caret({ path: [0, 0], offset: 3 }));
  assert.equal(key(e, "Enter"), false);
});

test("Backspace at the start of a summary takes the section away and keeps the caret on the same text", () => {
  const e = make("<p>before</p><details><summary>Sum</summary><p>body</p></details>");
  e.setSelection(caret({ path: [1, 0], offset: 0 }));
  assert.equal(key(e, "Backspace"), true);
  assert.equal(out(e), "<p>before</p><p>Sum</p><p>body</p>");
  assert.deepEqual(e.selection.focus, { path: [1], offset: 0 });
  e.setSelection(caret({ path: [1], offset: 1 }));
  assert.equal(key(e, "Backspace"), false);
});

test("a section keeps a summary first: pasting a list over the summary puts an empty summary back in front", () => {
  const e = make("<details open><summary></summary><p>body</p></details>");
  e.setSelection(caret({ path: [0, 0], offset: 0 }));
  e.apply("paste", (d, s) => insertBlocks(d, s, importHtml("<ul><li>x</li></ul><p>y</p>").blocks));
  const section = e.document.blocks[0];
  assert.ok(section?.type === "quote" && section.details === "open");
  assert.equal(section.blocks[0]?.type, "p");
  assert.ok(out(e).startsWith("<details open><summary>"));
});

test("Enter on an empty last paragraph of a section's content leaves the section, as in a quote", () => {
  const e = make("<details open><summary>S</summary><p>a</p><p></p></details>");
  e.setSelection(caret({ path: [0, 2], offset: 0 }));
  e.apply("enter", (d, s) => splitBlock(d, s));
  assert.equal(out(e), "<details open><summary>S</summary><p>a</p></details><p></p>");
});

test("a summary turned into a heading or code stays the summary, with its text", () => {
  const e = make("<details open><summary>Sum</summary><p>body</p></details>");
  e.setSelection(caret({ path: [0, 0], offset: 1 }));
  e.commands.run("block.heading", 2);
  assert.equal(out(e), "<details open><summary>Sum</summary><p>body</p></details>");
  e.commands.run("block.code");
  assert.equal(out(e), "<details open><summary>Sum</summary><p>body</p></details>");
});

test("the toolbar has a toggle for sections", () => {
  const e = make("<p>a</p>");
  assert.ok(e.ui.items("toolbar.main").some((i) => i.id === "details" && i.kind === "toggle" && i.command === "block.details"));
});

test("with only a caret, and wherever the block is, block.details makes a section with the caret in its summary", () => {
  const cases: readonly [name: string, html: string, anchor: number[], focus: number[], wanted: string][] = [
    ["a caret", "<p>a</p><p>b</p>", [1], [1], "<p>a</p><details open><summary></summary><p>b</p></details>"],
    ["a selection made backwards", "<p>a</p><p>b</p>", [1], [0], "<details open><summary></summary><p>a</p><p>b</p></details>"],
    ["a heading", "<h2>a</h2>", [0], [0], "<details open><summary></summary><h2>a</h2></details>"],
    ["a list", "<ul><li>a</li></ul>", [0, 0], [0, 0], "<details open><summary></summary><ul><li>a</li></ul></details>"],
    ["a table cell", "<table><tbody><tr><td><p>a</p><p>b</p></td></tr></tbody></table>", [0, 0, 0, 1], [0, 0, 0, 1], "<table><tbody><tr><td><p>a</p><details open><summary></summary><p>b</p></details></td></tr></tbody></table>"],
  ];
  for (const [name, html, anchor, focus, wanted] of cases) {
    const e = make(html);
    e.setSelection({ anchor: { path: anchor, offset: 0 }, focus: { path: focus, offset: 0 } });
    assert.equal(e.commands.run("block.details"), true, name);
    assert.equal(out(e), wanted, name);
    assert.equal(hasContainer(e.document, e.selection.focus.path), true, name);
    assert.equal(e.commands.state("block.details").active, true, name);
    type(e, "S");
    assert.equal(out(e), wanted.replace("<summary></summary>", "<summary>S</summary>"), name);
  }
});

test("inside a quote, block.details leaves the quote as it is", () => {
  const e = make("<blockquote><p>a</p><p>b</p></blockquote>");
  e.setSelection({ anchor: { path: [0, 1], offset: 0 }, focus: { path: [0, 1], offset: 0 } });
  assert.equal(e.commands.run("block.details"), false);
  assert.equal(out(e), "<blockquote><p>a</p><p>b</p></blockquote>");
});

test("a summary with a line break, made code, keeps the break", () => {
  const e = make("<details open><summary>one<br>two</summary><p>b</p></details>");
  e.setSelection({ anchor: { path: [0, 0], offset: 0 }, focus: { path: [0, 0], offset: 0 } });
  assert.equal(e.commands.run("block.code"), true);
  assert.equal(out(e), "<details open><summary>one<br>two</summary><p>b</p></details>");
});

test("taking a section away keeps the far end of a selection that reaches past it on the same text", () => {
  const e = make("<details open><summary>s</summary><p>a</p></details><p>x</p><p>y</p>");
  e.setSelection({ anchor: { path: [1], offset: 1 }, focus: { path: [0, 1], offset: 0 } });
  assert.equal(e.commands.run("block.details"), true);
  assert.equal(out(e), "<p>s</p><p>a</p><p>x</p><p>y</p>");
  assert.deepEqual(e.selection, { anchor: { path: [2], offset: 1 }, focus: { path: [1], offset: 0 } });
});
