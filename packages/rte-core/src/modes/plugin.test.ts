import assert from "node:assert/strict";
import { test } from "node:test";
import { createEngine } from "../core.ts";
import { insertBlocks, insertLineBreak, insertText, splitBlock } from "../edit.ts";
import type { Engine } from "../engine.ts";
import { exportHtml } from "../export.ts";
import { importHtml, importText } from "../import.ts";
import { caret, type Selection } from "../path.ts";
import { mode, plainText, type Mode } from "./plugin.ts";

const make = (kind: Mode, html: string): Engine => {
  const e = createEngine({ platform: "other", onWarning: (w) => assert.fail(w.message) });
  e.use(mode(kind));
  e.setDocument(importHtml(html, e.importOptions));
  return e;
};
const out = (e: Engine): string => exportHtml(e.document, "", e.exportOptions);
const at = (e: Engine, offset: number): void => e.setSelection(caret({ path: [0], offset }));
const type = (e: Engine, text: string): boolean => e.apply("type", (d, s) => insertText(d, s, text));
const enter = (e: Engine): boolean => e.apply("split", (d, s) => splitBlock(d, s));
const range = (a: number, b: number): Selection => ({ anchor: { path: [0], offset: a }, focus: { path: [0], offset: b } });

test("inline: blocks become lines of one text, with no wrapper in the HTML", () => {
  const e = make("inline", '<h2 id="x">Title</h2><p style="text-align: center">one <strong>two</strong></p><ul><li>item</li></ul>');
  assert.equal(out(e), "Title<br>one <strong>two</strong><br>item");
});

test("inline: Enter makes a line break and keeps the caret after it", () => {
  const e = make("inline", "ab");
  at(e, 1);
  assert.equal(enter(e), true);
  assert.equal(out(e), "a<br>b");
  type(e, "x");
  assert.equal(out(e), "a<br>xb");
});

test("inline: a line break survives being read back", () => {
  assert.equal(out(make("inline", "a<br>b")), "a<br>b");
});

test("inline: images and tables are not kept", () => {
  const e = make("inline", '<p>a<img src="a.png" alt="x">b</p><table><tr><td>c</td><td>d</td></tr></table>');
  assert.equal(out(e), "ab<br>c<br>d");
});

test("inline: the block commands change nothing and make no undo step", () => {
  const e = make("inline", "ab");
  at(e, 1);
  for (const name of ["block.quote", "block.code"]) e.commands.run(name);
  e.commands.run("block.heading", 2);
  e.commands.run("block.align", "center");
  assert.equal(out(e), "ab");
  assert.equal(e.canUndo, false);
});

test("inline: the toolbar has no block items, and gets them back when the plugin goes", () => {
  const e = createEngine({ platform: "other" });
  const all = e.ui.items("toolbar.main").map((i) => i.id);
  const remove = e.use(mode("inline"));
  const ids = e.ui.items("toolbar.main").map((i) => i.id);
  assert.ok(ids.includes("bold") && ids.includes("link") && ids.includes("undo"));
  assert.deepEqual(ids.filter((id) => /^(block|quote|code-block|rule|align-|direction-|indent|outdent)/.test(id)), []);
  remove();
  assert.deepEqual(e.ui.items("toolbar.main").map((i) => i.id), all);
});

test("single-line: Enter and Shift+Enter change nothing and make no undo step", () => {
  const e = make("single-line", "<p>ab</p>");
  for (const offset of [0, 1, 2]) {
    at(e, offset);
    assert.equal(enter(e), false, `Enter at ${offset}`);
    assert.equal(e.apply("break", insertLineBreak), false, `break at ${offset}`);
    assert.deepEqual(e.selection, caret({ path: [0], offset }));
  }
  assert.equal(out(e), "ab");
  assert.equal(e.canUndo, false);
});

test("single-line: several lines read or pasted are joined with spaces", () => {
  const e = make("single-line", "<p>one</p><p>two<br>three</p><p></p><p>four </p><p>five</p>");
  assert.equal(out(e), "one two three four five");
  const p = make("single-line", "<p>ab</p>");
  at(p, 1);
  p.apply("paste", (d, s) => insertBlocks(d, s, importText("x\ny")));
  assert.equal(out(p), "ax yb");
  assert.deepEqual(p.selection, caret({ path: [0], offset: 4 }));
});

test("single-line: marks are kept", () => {
  const e = make("single-line", "<p>ab</p>");
  e.setSelection(range(0, 2));
  e.commands.run("format.bold");
  assert.equal(out(e), "<strong>ab</strong>");
});

test("plain: only text and line breaks are kept", () => {
  const e = make("plain", '<h1>A <em>b</em></h1><p><a href="https://e.test">c</a><img src="a.png"></p>');
  assert.equal(out(e), "A b<br>c");
  e.setSelection(range(0, 1));
  assert.equal(e.commands.run("format.bold"), false);
  assert.equal(out(e), "A b<br>c");
  assert.equal(e.canUndo, false);
});

test("plain: plainText gives the lines, and the HTML is safe to put in a page", () => {
  const e = make("plain", "<p>1 &lt; 2 &amp; 3</p><p>next</p>");
  assert.equal(plainText(e.document), "1 < 2 & 3\nnext");
  assert.equal(out(e), "1 &lt; 2 &amp; 3<br>next");
});

test("plain: pre-formatted text keeps its lines", () => {
  assert.equal(plainText(make("plain", "<pre><code>a\n  b</code></pre>").document), "a\n  b");
});

test("plain: the toolbar offers no formatting", () => {
  const ids = make("plain", "").ui.items("toolbar.main").map((i) => i.id);
  assert.deepEqual(ids.sort(), ["redo", "symbols", "undo"]);
});

test("undo goes back one step at a time as usual", () => {
  const e = make("inline", "ab");
  at(e, 2);
  type(e, "c");
  enter(e);
  // A break at the very end is written twice, as everywhere in the editor, so that it is there when read back.
  assert.equal(out(e), "abc<br><br>");
  assert.equal(out(make("inline", out(e))), "abc<br><br>");
  e.undo();
  assert.equal(out(e), "abc");
  e.undo();
  assert.equal(out(e), "ab");
});
