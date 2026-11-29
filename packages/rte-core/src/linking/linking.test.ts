import assert from "node:assert/strict";
import { test } from "node:test";
import { createEngine } from "../core.ts";
import { insertBlocks } from "../edit.ts";
import { exportHtml } from "../export.ts";
import { importHtml } from "../import.ts";
import type { Path } from "../path.ts";
import { anchorTargets, slugOf, tableOfContents, withHeadingIds } from "./anchors.ts";
import { linking, type LinkingOptions } from "./plugin.ts";

const make = (html: string, options: LinkingOptions = {}) => {
  const e = createEngine({ doc: importHtml(html), platform: "other", onWarning: (w) => { throw new Error(w.message); } });
  e.use(linking(options));
  return e;
};
type E = ReturnType<typeof make>;
const html = (e: E) => exportHtml(e.document);
const sel = (e: E, from: [Path, number], to: [Path, number] = from) => e.setSelection({ anchor: { path: from[0], offset: from[1] }, focus: { path: to[0], offset: to[1] } });

test("an id from a heading's words: lower case, accents off, dashes, and always starting with a letter", () => {
  assert.equal(slugOf("Café au lait: the Basics!"), "cafe-au-lait-the-basics");
  assert.equal(slugOf("2024 results"), "h-2024-results");
  assert.equal(slugOf("¿?"), "h-section");
  assert.equal(slugOf("Fn 1"), "h-fn-1", "never what looks like a footnote's id");
  assert.equal(slugOf("x".repeat(90)).length, 60);
});

test("the places a link can lead to: every heading (stored id or the one it would get, never repeating) and paragraphs with an anchor", () => {
  const doc = importHtml('<h1>Intro</h1><p id="note">A note</p><h2 id="intro-2">Kept</h2><h2>Intro</h2><blockquote><h3>Intro</h3></blockquote><table><tbody><tr><td><h4>In a cell</h4></td></tr></tbody></table>');
  assert.deepEqual(anchorTargets(doc).map((t) => [t.id, t.text, t.level, t.stored]), [
    ["intro", "Intro", 1, false], ["note", "A note", 0, true], ["intro-2", "Kept", 2, true], ["intro-3", "Intro", 2, false], ["intro-4", "Intro", 3, false], ["in-a-cell", "In a cell", 4, false],
  ]);
  assert.deepEqual(tableOfContents(doc).map((t) => `${t.level} ${t.id}`), ["1 intro", "2 intro-2", "2 intro-3", "3 intro-4", "4 in-a-cell"]);
});

test("a link to a heading by the id it would get stores that id on the heading, in the same undo step, so later changes to its words keep the link", () => {
  const e = make("<h2>Getting started</h2><p>see here</p>");
  assert.deepEqual(e.commands.state("anchor.targets").value, [{ value: "#getting-started", label: "Getting started" }]);
  sel(e, [[1], 4], [[1], 8]);
  assert.equal(e.commands.run("link.set", { href: "#getting-started" }), true);
  assert.equal(html(e), '<h2 id="getting-started">Getting started</h2><p>see <a href="#getting-started">here</a></p>');
  e.undo();
  assert.equal(html(e), "<h2>Getting started</h2><p>see here</p>", "one undo takes the link and the id away together");
});

test("the same id twice (a split heading, a copied block) is put right: the first keeps it", () => {
  const e = make("<p>x</p>");
  e.apply("load", () => ({ doc: importHtml('<h2 id="a">One</h2><h2 id="a">Two</h2><p id="b">x</p>'), selection: e.selection }));
  assert.equal(html(e), '<h2 id="a">One</h2><h2>Two</h2><p id="b">x</p>');
});

test("headingIds gives each heading the caret is not in its id, and keeps it when the words change", () => {
  const e = make("<h2>Old words</h2><p>body</p>", { headingIds: true });
  sel(e, [[1], 4]);
  e.apply("type", (doc, s) => ({ doc: importHtml(exportHtml(doc).replace("body", "body!")), selection: s }));
  assert.equal(html(e), '<h2 id="old-words">Old words</h2><p>body!</p>');
  e.apply("type", (doc, s) => ({ doc: importHtml(exportHtml(doc).replace("Old words", "New words")), selection: s }));
  assert.match(html(e), /<h2 id="old-words">New words<\/h2>/, "a stored id stays put");
});

test("headingIds leaves alone the heading being typed in, so it does not get the id of its first letter", () => {
  const e = make("<h2>I</h2>", { headingIds: true });
  sel(e, [[0], 1]);
  e.apply("type", (doc, s) => ({ doc: importHtml(exportHtml(doc).replace("I<", "In<")), selection: s }));
  assert.equal(html(e), "<h2>In</h2>");
});

test("without headingIds, no heading gets an id that nothing points to", () => {
  const e = make("<h2>Words</h2><p>body</p>");
  sel(e, [[1], 4]);
  e.apply("type", (doc, s) => ({ doc: importHtml(exportHtml(doc).replace("body", "body!")), selection: s }));
  assert.equal(html(e), "<h2>Words</h2><p>body!</p>");
});

test("anchor.set names the paragraph or heading at the caret, refuses a bad or taken name, and takes the name away when empty", () => {
  const e = make('<p>one</p><p id="taken">two</p><pre>code</pre>');
  sel(e, [[0], 1]);
  assert.deepEqual(e.commands.state("anchor.set").value, { id: "" });
  assert.equal(e.commands.run("anchor.set", { id: "first" }), true);
  assert.equal(html(e), '<p id="first">one</p><p id="taken">two</p><pre>code</pre>');
  assert.deepEqual(e.commands.state("anchor.set").value, { id: "first" });
  assert.equal(e.commands.run("anchor.set", { id: "1bad" }), false);
  assert.equal(e.commands.run("anchor.set", { id: "taken" }), false);
  assert.equal(e.commands.run("anchor.set", { id: "" }), true);
  assert.equal(html(e), '<p>one</p><p id="taken">two</p><pre>code</pre>');
  sel(e, [[2], 1]);
  assert.equal(e.commands.state("anchor.set").enabled, false, "a code block has no anchor");
});

test("the anchor dialog's own check names the problem and the field", () => {
  const e = make('<p>one</p><p id="taken">two</p>');
  sel(e, [[0], 1]);
  const item = e.ui.items("toolbar.main").find((i) => i.id === "anchor");
  assert.ok(item?.kind === "dialog" && item.validate);
  if (item?.kind !== "dialog" || !item.validate) return;
  assert.equal(item.validate({ id: "" }, e.snapshot), undefined);
  assert.equal(item.validate({ id: "ok" }, e.snapshot), undefined);
  assert.equal(item.validate({ id: "a b" }, e.snapshot)?.key, "item.anchor.invalid");
  assert.equal(item.validate({ id: "taken" }, e.snapshot)?.key, "item.anchor.taken");
  assert.ok(item.messages?.["item.anchor.taken"]);
});

test("anchor.targets moves the caret to a place; link.open does the same for a #place and opens anything else outside", () => {
  const opened: string[] = [];
  const e = make('<p>top <a href="#end">jump</a> <a href="https://x.test">out</a></p><blockquote><h2>End</h2></blockquote>', { openLink: (h) => opened.push(h) });
  sel(e, [[0], 6]);
  assert.equal(e.commands.state("link.open").enabled, true);
  assert.equal(e.commands.run("link.open"), true);
  assert.deepEqual(e.selection.focus, { path: [1, 0], offset: 0 });
  sel(e, [[0], 10]);
  assert.equal(e.commands.run("link.open"), true);
  assert.deepEqual(opened, ["https://x.test"]);
  sel(e, [[0], 1]);
  assert.equal(e.commands.state("link.open").enabled, false);
  assert.equal(e.commands.run("anchor.targets", "#nowhere"), false);
});

test("link.open opens only an address the content policy allows, also when it is handed one", () => {
  const opened: string[] = [];
  const e = make('<p><a href="https://x.test/b">x</a></p>', { openLink: (h) => opened.push(h) });
  sel(e, [[0], 1]);
  for (const href of ["javascript:alert(1)", " javascript:alert(1)", "\u2006javascript:alert(1)", "java\tscript:alert(1)", "data:text/html,x", "vbscript:x"]) assert.equal(e.commands.run("link.open", href), false, JSON.stringify(href));
  assert.equal(e.commands.run("link.open", "https://x.test/a"), true);
  assert.deepEqual(opened, ["https://x.test/a"]);
});

test("the repairs still run after edits that needed none: a new link to a heading, and an id used twice", () => {
  const e = make('<h2>Notes</h2><p>one</p><p id="a">two</p>');
  const put = (name: string, html: string) => e.apply(name, () => ({ doc: importHtml(html), selection: e.selection }));
  put("type", '<h2>Notes</h2><p>one more</p><p id="a">two</p>');
  put("type", '<h2>Notes</h2><p>one <a href="#notes">more</a></p><p id="a">two</p>');
  assert.match(html(e), /^<h2 id="notes">Notes<\/h2>/);
  put("type", '<h2 id="notes">Notes</h2><p id="a">one <a href="#notes">more</a></p><p id="a">two</p>');
  assert.equal((html(e).match(/id="a"/g) ?? []).length, 1);
});

test("an address pasted over selected text links that text, keeping its formatting; other pastes are left alone", () => {
  const e = make("<p>read <strong>this</strong> now</p><pre>code</pre>");
  const handlers = (e as unknown as { pasteHandlers: ((d: { text?: string; html?: string }) => unknown)[] }).pasteHandlers;
  const paste = (data: { text?: string; html?: string }) => handlers.map((h) => h(data)).find(Boolean) as ReturnType<typeof importHtml>["blocks"] | undefined;
  sel(e, [[0], 5], [[0], 9]);
  const blocks = paste({ text: " https://x.test/a " });
  assert.ok(blocks);
  const done = insertBlocks(e.document, e.selection, blocks ?? []);
  assert.equal(exportHtml(done.doc), '<p>read <a href="https://x.test/a"><strong>this</strong></a> now</p><pre>code</pre>');
  assert.equal(paste({ text: "https://x.test/a", html: '<a href="https://x.test/a">https://x.test/a</a>' }) !== undefined, true, "the same address as rich text too");
  assert.equal(paste({ text: "two words" }), undefined, "not an address");
  assert.equal(paste({ text: "javascript:alert(1)" }), undefined);
  assert.equal(paste({ text: "https://x.test", html: "<p>A whole paragraph</p>" }), undefined, "rich content that is more than the address");
  sel(e, [[0], 1]);
  const atCaret = paste({ text: "https://x.test/b" });
  assert.equal(exportHtml(insertBlocks(e.document, e.selection, atCaret ?? []).doc), '<p>r<a href="https://x.test/b">https://x.test/b</a>ead <strong>this</strong> now</p><pre>code</pre>', "at a caret, the address comes in as a link");
  sel(e, [[1], 0], [[1], 2]);
  assert.equal(paste({ text: "https://x.test" }), undefined, "not in code");
  const off = make("<p>abc</p>", { pasteLinks: false });
  sel(off, [[0], 0], [[0], 3]);
  assert.equal((off as unknown as { pasteHandlers: unknown[] }).pasteHandlers.length, 0);
});

test("withHeadingIds stores the ids a table of contents reports, so its links lead somewhere in the HTML", () => {
  const doc = importHtml('<h1>Intro</h1><p>x</p><h2 id="kept">Kept</h2><h2>Intro</h2>');
  const out = exportHtml(withHeadingIds(doc));
  assert.equal(out, '<h1 id="intro">Intro</h1><p>x</p><h2 id="kept">Kept</h2><h2 id="intro-2">Intro</h2>');
  for (const entry of tableOfContents(doc)) assert.ok(out.includes(`id="${entry.id}"`), entry.id);
  assert.equal(withHeadingIds(importHtml("<p>no headings</p>")).blocks.length, 1);
});
