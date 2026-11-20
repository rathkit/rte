import assert from "node:assert/strict";
import { test } from "node:test";
import { createEngine } from "./core.ts";
import { exportHtml } from "./export.ts";
import { importHtml } from "./import.ts";
import { lists } from "./lists/plugin.ts";
import { caret, containerPaths, type Path } from "./path.ts";

const make = (html: string) => {
  const e = createEngine({ doc: importHtml(html), platform: "other", onWarning: (w) => { throw new Error(w.message); } });
  e.use(lists());
  return e;
};
const html = (e: ReturnType<typeof make>) => exportHtml(e.document);
const sel = (e: ReturnType<typeof make>, from: [Path, number], to: [Path, number] = from) => e.setSelection({ anchor: { path: from[0], offset: from[1] }, focus: { path: to[0], offset: to[1] } });

test("code block: paragraphs and headings become code (marks dropped), and back to paragraphs", () => {
  const e = make("<p>one <strong>two</strong></p><h2>three</h2><p>four</p>");
  sel(e, [[0], 0], [[1], 2]);
  assert.equal(e.commands.state("block.code").active, false);
  e.commands.run("block.code");
  assert.equal(html(e), "<pre>one two</pre><pre>three</pre><p>four</p>");
  assert.equal(e.commands.state("block.code").active, true);
  e.commands.run("block.code");
  assert.equal(html(e), "<p>one two</p><p>three</p><p>four</p>");
  e.undo();
  assert.equal(html(e), "<pre>one two</pre><pre>three</pre><p>four</p>");
});

test("code block: its lines become line breaks when it turns back into a paragraph or heading (found by the property tests)", () => {
  const e = make("<pre>one\ntwo\n</pre><pre>three\nfour</pre>");
  sel(e, [[0], 1]);
  e.commands.run("block.code");
  assert.equal(html(e), "<p>one<br>two<br><br></p><pre>three\nfour</pre>");
  assert.deepEqual(e.document.blocks[0], { type: "p", content: [{ type: "text", text: "one", marks: [] }, { type: "br" }, { type: "text", text: "two", marks: [] }, { type: "br" }] });
  sel(e, [[1], 7]);
  e.commands.run("block.heading", 2);
  assert.equal(html(e), "<p>one<br>two<br><br></p><h2>three<br>four</h2>");
  assert.deepEqual(e.selection.focus, { path: [1], offset: 7 });
});

test("code block: an empty first line survives export and import (found by the property tests)", () => {
  // HTML drops a new line right after <pre>, so one the text starts with is written twice.
  const doc = { blocks: [{ type: "pre" as const, text: "\nü" }] };
  assert.equal(exportHtml(doc), "<pre>\n\nü</pre>");
  assert.deepEqual(importHtml(exportHtml(doc)), doc);
});

test("quote: wraps the selected blocks, lifts them out again, and keeps the rest of the quote", () => {
  const e = make("<p>a</p><p>b</p><p>c</p><p>d</p>");
  sel(e, [[1], 0], [[2], 1]);
  e.commands.run("block.quote");
  assert.equal(html(e), "<p>a</p><blockquote><p>b</p><p>c</p></blockquote><p>d</p>");
  assert.deepEqual(e.selection.anchor.path, [1, 0]);
  assert.deepEqual(e.selection.focus.path, [1, 1]);
  assert.equal(e.commands.state("block.quote").active, true);
  sel(e, [[1, 1], 0]);
  e.commands.run("block.quote");
  assert.equal(html(e), "<p>a</p><blockquote><p>b</p></blockquote><p>c</p><p>d</p>", "only the selected block leaves");
  sel(e, [[1, 0], 0]);
  e.commands.run("block.quote");
  assert.equal(html(e), "<p>a</p><p>b</p><p>c</p><p>d</p>");
});

test("quote takes lists with it, works inside a table cell, and does nothing across different parents", () => {
  const e = make("<p>a</p><ul><li>x</li><li>y</li></ul>");
  sel(e, [[0], 0], [[1, 1], 0]);
  e.commands.run("block.quote");
  assert.equal(html(e), "<blockquote><p>a</p><ul><li>x</li><li>y</li></ul></blockquote>");
  const cell = make("<table><tbody><tr><td><p>in</p><p>cell</p></td><td>x</td></tr></tbody></table>");
  sel(cell, [[0, 0, 0, 0], 0]);
  cell.commands.run("block.quote");
  assert.equal(html(cell), "<table><tbody><tr><td><blockquote><p>in</p></blockquote><p>cell</p></td><td>x</td></tr></tbody></table>");
  const mixed = make("<blockquote><p>q</p></blockquote><p>p</p>");
  sel(mixed, [[0, 0], 0], [[1], 1]);
  assert.equal(mixed.commands.run("block.quote"), false);
});

test("horizontal rule: after the block, or in place of an empty paragraph, with the caret in a paragraph after it", () => {
  const e = make("<p>one</p><p>two</p>");
  sel(e, [[0], 1]);
  e.commands.run("block.rule");
  assert.equal(html(e), "<p>one</p><hr><p></p><p>two</p>");
  assert.deepEqual(e.selection.focus.path, [2]);
  const empty = make("<p>one</p><p></p>");
  sel(empty, [[1], 0]);
  empty.commands.run("block.rule");
  assert.equal(html(empty), "<p>one</p><hr><p></p>");
  assert.deepEqual(empty.selection.focus.path, [2]);
});

test("colors: set on a range, replaced, read back, taken away, and chosen for the next text at a caret", () => {
  const e = make("<p>one two</p>");
  sel(e, [[0], 0], [[0], 3]);
  e.commands.run("format.color", "#C62828");
  assert.equal(html(e), '<p><span style="color: #c62828;">one</span> two</p>');
  assert.equal(e.commands.state("format.color").value, "#c62828");
  assert.equal(e.commands.state("format.color").active, true);
  e.commands.run("format.color", "blue");
  assert.equal(html(e), '<p><span style="color: blue;">one</span> two</p>');
  e.commands.run("format.background", "yellow");
  assert.match(html(e), /background-color: yellow/);
  e.commands.run("format.color", "");
  assert.doesNotMatch(html(e), /color: blue/);
  assert.equal(e.commands.run("format.color", "url(x)"), false, "not a color");
  assert.equal(e.commands.run("format.color", "red; x"), false);
  sel(e, [[0], 7]);
  e.commands.run("format.color", "green");
  assert.equal(e.commands.state("format.color").value, "green", "reported at once");
});

test("clear formatting removes marks but keeps links, for a range and for the next text at a caret", () => {
  const e = make('<p><strong>b</strong> <em>i</em> <a href="https://x.test">l</a> <span style="color: red;">c</span></p>');
  sel(e, [[0], 0], [[0], 7]);
  e.commands.run("format.clear");
  assert.equal(html(e), '<p>b i <a href="https://x.test">l</a> c</p>');
  const caretCase = make("<p><strong>bold</strong></p>");
  sel(caretCase, [[0], 4]);
  assert.equal(caretCase.commands.state("format.bold").active, true);
  caretCase.commands.run("format.clear");
  assert.equal(caretCase.commands.state("format.bold").active, false);
});

test("document.setHtml replaces the document as one undo step and reads the HTML like anything pasted", () => {
  const e = make("<p>old</p>");
  assert.equal(e.commands.run("document.setHtml", { html: '<h1>New</h1>\n<p onclick="x()">kept <script>bad()</script>text</p>' }), true);
  assert.equal(html(e), "<h1>New</h1><p>kept text</p>");
  e.undo();
  assert.equal(html(e), "<p>old</p>");
  assert.equal(e.commands.run("document.setHtml", {}), false);
  const readOnly = createEngine({ doc: importHtml("<p>x</p>"), platform: "other", readOnly: true });
  assert.equal(readOnly.commands.run("document.setHtml", { html: "<p>y</p>" }), false);
});

test("text direction: read from dir, written back, set per paragraph and heading, kept when the block is retyped or split", () => {
  const e = make('<p dir="rtl">مرحبا</p><h2 dir="LTR">Title</h2><p dir="auto">auto</p><p>plain</p>');
  assert.equal(html(e), '<p dir="rtl">مرحبا</p><h2 dir="ltr">Title</h2><p>auto</p><p>plain</p>', "auto and absent are not said");
  sel(e, [[3], 2]);
  assert.equal(e.commands.state("block.direction").value, "");
  e.commands.run("block.direction", "rtl");
  assert.equal(html(e).endsWith('<p dir="rtl">plain</p>'), true);
  assert.equal(e.commands.state("block.direction").value, "rtl");
  e.commands.run("block.heading", 2);
  assert.match(html(e), /<h2 dir="rtl">plain<\/h2>/, "retyping keeps the direction");
  sel(e, [[3], 2]);
  e.commands.run("block.direction", "ltr");
  e.commands.run("block.direction", "");
  assert.match(html(e), /<h2>plain<\/h2>/, "back to following its surroundings");
  sel(e, [[0], 2]);
  const split = make('<p dir="rtl">abcd</p>');
  sel(split, [[0], 2]);
  assert.equal(split.commands.run("block.direction", "bogus"), true, "an unknown value means no direction");
  assert.equal(html(split), "<p>abcd</p>");
});

test("Enter in a right-to-left paragraph makes the next one right-to-left too", async () => {
  const { splitBlock } = await import("./edit.ts");
  const result = splitBlock(importHtml('<p dir="rtl" style="text-align: center;">abcd</p>'), caret({ path: [0], offset: 2 }));
  assert.equal(exportHtml(result.doc), '<p dir="rtl" style="text-align: center;">ab</p><p dir="rtl" style="text-align: center;">cd</p>');
});

test("indent: read from margins in the units word processors use, written as steps of 2em, moved by the commands up to a limit", () => {
  const e = make('<p style="margin-left: 0.5in">a</p><p style="margin-left: 36pt">b</p><p style="margin-left: 40px">c</p><p style="margin-left: 8px">d</p><p dir="rtl" style="margin-right: 64px">e</p><p style="margin-right: 64px">f</p>');
  assert.equal(html(e), '<p style="margin-left: 4em;">a</p><p style="margin-left: 4em;">b</p><p style="margin-left: 2em;">c</p><p>d</p><p dir="rtl" style="margin-right: 4em;">e</p><p>f</p>', "a start margin only; under a step is none; a right-to-left block indents from the right");
  const p = make("<p>one</p>");
  sel(p, [[0], 1]);
  assert.equal(p.commands.state("block.outdent").enabled, false, "nothing to take back");
  for (let i = 0; i < 12; i++) p.commands.run("block.indent");
  assert.equal(html(p), '<p style="margin-left: 16em;">one</p>', "stops at eight steps");
  assert.equal(p.commands.state("block.indent").enabled, false);
  p.commands.run("block.outdent");
  assert.equal(p.commands.state("block.indent").value, 7);
  const aligned = make('<h2 style="text-align: center">t</h2>');
  sel(aligned, [[0], 0]);
  aligned.commands.run("block.indent");
  assert.equal(html(aligned), '<h2 style="text-align: center; margin-left: 2em;">t</h2>');
  aligned.commands.run("block.heading", 0);
  assert.match(html(aligned), /<p style="text-align: center; margin-left: 2em;">t<\/p>/, "retyping keeps it");
});

test("indent: Enter keeps it, and in a list the same commands move the item", async () => {
  const { splitBlock } = await import("./edit.ts");
  const result = splitBlock(importHtml('<p style="margin-left: 4em">abcd</p>'), caret({ path: [0], offset: 2 }));
  assert.equal(exportHtml(result.doc), '<p style="margin-left: 4em;">ab</p><p style="margin-left: 4em;">cd</p>');
  const list = make("<ul><li>one</li><li>two</li></ul>");
  sel(list, [[0, 1], 0]);
  assert.equal(list.commands.state("block.indent").enabled, true);
  list.commands.run("block.indent");
  assert.equal(html(list), "<ul><li>one<ul><li>two</li></ul></li></ul>");
  list.commands.run("block.outdent");
  assert.equal(html(list), "<ul><li>one</li><li>two</li></ul>");
});

test("links can open in a new tab: read from target, written with rel, set and reported by the link command", () => {
  const e = make('<p><a href="https://x.test" target="_blank">one</a> <a href="https://y.test" target="_self">two</a></p>');
  assert.equal(html(e), '<p><a href="https://x.test" target="_blank" rel="noopener noreferrer">one</a> <a href="https://y.test">two</a></p>');
  sel(e, [[0], 1]);
  assert.deepEqual(e.commands.state("link.set").value, { href: "https://x.test", newTab: true, title: "", rel: "", text: "one" });
  sel(e, [[0], 5]);
  assert.deepEqual(e.commands.state("link.set").value, { href: "https://y.test", newTab: false, title: "", rel: "", text: "two" });
  e.commands.run("link.set", { href: "https://y.test", newTab: true });
  assert.match(html(e), /<a href="https:\/\/y\.test" target="_blank" rel="noopener noreferrer">two<\/a>/);
  e.commands.run("link.set", { href: "https://y.test" });
  assert.match(html(e), /<a href="https:\/\/y\.test">two<\/a>/, "without newTab it is a plain link again");
  const plain = make("<p>text</p>");
  sel(plain, [[0], 0], [[0], 4]);
  plain.commands.run("link.set", { href: "https://z.test", newTab: true });
  assert.equal(html(plain), '<p><a href="https://z.test" target="_blank" rel="noopener noreferrer">text</a></p>');
});
