// Links with words, a title and link types, under the editor's content policy; and the anchors (ids) of paragraphs and headings.
import assert from "node:assert/strict";
import { test } from "node:test";
import { setBlockType } from "./blocks.ts";
import { createEngine } from "./core.ts";
import { splitBlock } from "./edit.ts";
import { exportHtml } from "./export.ts";
import { importHtml, type ImportOptions } from "./import.ts";
import type { ContentOptions } from "./policy.ts";
import { defaultPaste } from "./paste.ts";
import type { Path } from "./path.ts";

const load = (html: string, options: ImportOptions = {}): string => exportHtml(importHtml(html, options));
const make = (html: string, content?: ContentOptions) =>
  createEngine({ doc: importHtml(html), platform: "other", ...(content ? { content } : {}), onWarning: (w) => { throw new Error(w.message); } });
const html = (e: ReturnType<typeof make>) => exportHtml(e.document);
const sel = (e: ReturnType<typeof make>, from: [Path, number], to: [Path, number] = from) => e.setSelection({ anchor: { path: from[0], offset: from[1] }, focus: { path: to[0], offset: to[1] } });

// ---- reading and writing ------------------------------------------------------------------------------------------

test("a link's title and link types are read and written, and only the allowed link types are kept", () => {
  assert.equal(load('<p><a href="https://x.test" title=" Home " rel="nofollow Bogus ugc">x</a></p>'), '<p><a href="https://x.test" title="Home" rel="nofollow ugc">x</a></p>');
  assert.equal(load('<p><a href="https://x.test" rel="me">x</a></p>'), '<p><a href="https://x.test">x</a></p>', "a link type that is not allowed is dropped");
  assert.equal(load('<p><a href="https://x.test" rel="noopener noreferrer nofollow">x</a></p>'), '<p><a href="https://x.test" rel="nofollow">x</a></p>', "noopener and noreferrer are not stored: they are written with a new tab");
  assert.equal(load('<p><a href="https://x.test" title="a &quot;b&quot; &lt;c&gt;">x</a></p>'), '<p><a href="https://x.test" title="a &quot;b&quot; &lt;c&gt;">x</a></p>', "a title is escaped");
});

test("a link that opens in a new tab writes noopener noreferrer once, with its own link types after them, and reads back the same", () => {
  const once = load('<p><a href="https://x.test" target="_blank" rel="noreferrer nofollow noopener">x</a></p>');
  assert.equal(once, '<p><a href="https://x.test" target="_blank" rel="noopener noreferrer nofollow">x</a></p>');
  assert.equal(load(once), once, "a round trip changes nothing");
});

test("two links side by side with the same address but a different title or tab are not merged into one", () => {
  assert.equal(load('<p><a href="https://x.test" title="A">a</a><a href="https://x.test" title="B">b</a></p>'), '<p><a href="https://x.test" title="A">a</a><a href="https://x.test" title="B">b</a></p>');
  assert.equal(load('<p><a href="https://x.test">a</a><a href="https://x.test" target="_blank">b</a></p>'), '<p><a href="https://x.test">a</a><a href="https://x.test" target="_blank" rel="noopener noreferrer">b</a></p>');
  assert.equal(load('<p><a href="https://x.test">a</a><a href="https://x.test">b</a></p>'), '<p><a href="https://x.test">ab</a></p>', "the same link twice is one link");
});

test("paragraphs and headings keep their anchor (id) through a round trip", () => {
  const source = '<h2 id="intro">Intro</h2><p id="p_1">Text</p><blockquote><h3 id="deep">Deep</h3></blockquote>';
  assert.equal(load(source), source);
});

test("an anchor written as an empty a (id, or the old name) becomes the id of the paragraph or heading it is in", () => {
  assert.equal(load('<h2><a name="top"></a>Top</h2>'), '<h2 id="top">Top</h2>');
  assert.equal(load('<p>Before <a id="here"></a>after</p>'), '<p id="here">Before after</p>');
  assert.equal(load('<h2 id="own"><a name="other"></a>Own</h2>'), '<h2 id="own">Own</h2>', "a block's own id wins");
  assert.equal(load('<p>One <a id="a1" href="https://x.test">link</a></p>'), '<p id="a1">One <a href="https://x.test">link</a></p>', "a link's id is an anchor too");
});

test("ids that are not safe names, and ids that look like the footnotes' own, are dropped", () => {
  assert.equal(load('<h2 id="fn-1">A</h2><h2 id="fnref-1">B</h2><h2 id="1st">C</h2><h2 id="a b">D</h2><h2 id="x&quot;y">E</h2>'), "<h2>A</h2><h2>B</h2><h2>C</h2><h2>D</h2><h2>E</h2>");
  assert.equal(load('<h2 id="ok">A</h2>', { keepIds: false }), "<h2>A</h2>", "keepIds: false drops them");
});

test("pasted content brings no ids: another page's anchors mean nothing here, and would clash", () => {
  assert.equal(exportHtml({ blocks: defaultPaste({ html: '<h2 id="intro">Intro</h2><p><a name="x"></a>t</p>' }) }), "<h2>Intro</h2><p>t</p>");
});

test("an id written in a document made in code is escaped", () => {
  assert.equal(exportHtml({ blocks: [{ type: "p", id: 'a"><script>', content: [] }] }), '<p id="a&quot;&gt;&lt;script&gt;"></p>');
});

test("splitting a heading in the middle leaves its id on the first half only", () => {
  const doc = importHtml('<h2 id="t">Titlehere</h2>');
  const split = splitBlock(doc, { anchor: { path: [0], offset: 5 }, focus: { path: [0], offset: 5 } });
  assert.equal(exportHtml(split.doc), '<h2 id="t">Title</h2><h2>here</h2>');
});

test("changing a block between paragraph and heading keeps its id, alignment and direction", () => {
  const doc = importHtml('<p id="k" dir="rtl" style="text-align: center;">Text</p>');
  const at = { anchor: { path: [0], offset: 1 }, focus: { path: [0], offset: 1 } };
  const heading = setBlockType(doc, at, { type: "h", level: 2 }).doc;
  assert.equal(exportHtml(heading), '<h2 id="k" dir="rtl" style="text-align: center;">Text</h2>');
  assert.equal(exportHtml(setBlockType(heading, at, { type: "h", level: 2 }).doc), '<p id="k" dir="rtl" style="text-align: center;">Text</p>');
});

// ---- the link command ----------------------------------------------------------------------------------------------

test("link.set with words at a caret outside a link puts a new link there, in one undo step", () => {
  const e = make("<p>ab</p>");
  sel(e, [[0], 1]);
  assert.equal(e.commands.run("link.set", { href: "https://x.test", text: "site" }), true);
  assert.equal(html(e), '<p>a<a href="https://x.test">site</a>b</p>');
  assert.deepEqual(e.selection.focus, { path: [0], offset: 5 }, "the caret is after the new link");
  e.undo();
  assert.equal(html(e), "<p>ab</p>");
});

test("link.set with new words replaces the selected text, carrying its formatting; unchanged words keep the formatting inside", () => {
  const e = make("<p>one <strong>two</strong> <em>th</em>ree</p>");
  sel(e, [[0], 4], [[0], 7]);
  assert.equal(e.commands.state("link.set").value && (e.commands.state("link.set").value as { text: string }).text, "two");
  e.commands.run("link.set", { href: "https://x.test", text: "2" });
  assert.equal(html(e), '<p>one <a href="https://x.test"><strong>2</strong></a> <em>th</em>ree</p>');
  sel(e, [[0], 6], [[0], 11]);
  e.commands.run("link.set", { href: "https://y.test", text: "three" });
  assert.equal(html(e), '<p>one <a href="https://x.test"><strong>2</strong></a> <a href="https://y.test"><em>th</em></a><a href="https://y.test">ree</a></p>', "the same words: the italic part stays italic");
});

test("link.set at a caret in a link edits the whole link: its address, words, title and link types", () => {
  const e = make('<p>go <a href="https://x.test">there</a> now</p>');
  sel(e, [[0], 5]);
  assert.deepEqual(e.commands.state("link.set").value, { href: "https://x.test", newTab: false, title: "", rel: "", text: "there" });
  e.commands.run("link.set", { href: "https://y.test", text: "here", title: "Y", rel: "nofollow junk", newTab: true });
  assert.equal(html(e), '<p>go <a href="https://y.test" title="Y" target="_blank" rel="noopener noreferrer nofollow">here</a> now</p>');
  sel(e, [[0], 4]);
  assert.deepEqual(e.commands.state("link.set").value, { href: "https://y.test", newTab: true, title: "Y", rel: "nofollow", text: "here" });
});

test("link.set follows the editor's content policy: strict refuses tel, loose allows ftp, and a fragment is always allowed", () => {
  const strict = make("<p>call</p>", { profile: "strict" });
  sel(strict, [[0], 0], [[0], 4]);
  assert.equal(strict.commands.run("link.set", { href: "tel:+15550100" }), false);
  assert.equal(html(strict), "<p>call</p>");
  const loose = make("<p>file</p>", { profile: "loose" });
  sel(loose, [[0], 0], [[0], 4]);
  assert.equal(loose.commands.run("link.set", { href: "ftp://files.test/a" }), true);
  assert.equal(html(loose), '<p><a href="ftp://files.test/a">file</a></p>');
  const plain = make("<h2 id=\"intro\">Intro</h2><p>see</p>");
  sel(plain, [[1], 0], [[1], 3]);
  assert.equal(plain.commands.run("link.set", { href: "#intro" }), true);
  assert.equal(html(plain), '<h2 id="intro">Intro</h2><p><a href="#intro">see</a></p>');
  for (const bad of ["javascript:alert(1)", " java\tscript:x", "C:\\x", ""]) assert.equal(plain.commands.run("link.set", { href: bad }), false, bad);
});

test("link.set is not available in a code block", () => {
  const e = make("<pre>code</pre>");
  sel(e, [[0], 1]);
  assert.equal(e.commands.state("link.set").enabled, false);
});
