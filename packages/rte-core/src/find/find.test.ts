import assert from "node:assert/strict";
import { test } from "node:test";
import { createEngine } from "../core.ts";
import { exportHtml } from "../export.ts";
import { importHtml } from "../import.ts";
import { caret, type Path } from "../path.ts";
import { find, type FindInfo } from "./plugin.ts";

const make = (html: string) => {
  const e = createEngine({ doc: importHtml(html), platform: "other", onWarning: (w) => { throw new Error(w.message); } });
  e.use(find());
  return e;
};
const info = (e: ReturnType<typeof make>): FindInfo => e.commands.state("find.set").value as FindInfo;
const html = (e: ReturnType<typeof make>) => exportHtml(e.document);
const at = (e: ReturnType<typeof make>, path: Path, offset: number) => e.setSelection(caret({ path, offset }));
const selected = (e: ReturnType<typeof make>) => `${e.selection.anchor.path.join(".")}:${e.selection.anchor.offset}-${e.selection.focus.offset}`;

test("a search finds every occurrence in document order, across paragraphs, list items and cells, ignoring case unless asked", () => {
  const e = make("<p>Cat and cat</p><ul><li>concat</li></ul><table><tbody><tr><td>CAT</td></tr></tbody></table>");
  e.commands.run("find.set", { query: "cat" });
  assert.deepEqual(info(e).matches.map((m) => `${m.path.join(".")}:${m.from}`), ["0:0", "0:8", "1.0:3", "2.0.0.0:0"]);
  e.commands.run("find.set", { matchCase: true });
  assert.deepEqual(info(e).matches.map((m) => `${m.path.join(".")}:${m.from}`), ["0:8", "1.0:3"]);
  e.commands.run("find.set", { matchCase: false, wholeWord: true });
  assert.deepEqual(info(e).matches.map((m) => `${m.path.join(".")}:${m.from}`), ["0:0", "0:8", "2.0.0.0:0"], "concat is not the word cat");
});

test("special characters in the query mean themselves, and an empty query finds nothing", () => {
  const e = make("<p>a.b a+b (x) [y] a*b</p>");
  for (const [query, count] of [["a.b", 1], ["a+b", 1], ["(x)", 1], ["[y]", 1], ["*", 1], ["", 0], ["\\", 0]] as const) {
    e.commands.run("find.set", { query });
    assert.equal(info(e).matches.length, count, query);
  }
});

test("next and previous select the matches one after another and wrap round", () => {
  const e = make("<p>x one x two x</p>");
  e.commands.run("find.set", { query: "x" });
  at(e, [0], 0);
  e.commands.run("find.next");
  assert.equal(selected(e), "0:0-1", "a caret before a match selects that match");
  assert.equal(info(e).index, 0);
  e.commands.run("find.next");
  assert.equal(selected(e), "0:6-7");
  e.commands.run("find.next");
  e.commands.run("find.next");
  assert.equal(selected(e), "0:0-1", "wrapped");
  e.commands.run("find.previous");
  assert.equal(selected(e), "0:12-13", "back round the other way");
  e.commands.run("find.set", { query: "nothing" });
  assert.equal(e.commands.run("find.next"), false);
  assert.equal(e.commands.state("find.next").enabled, false);
});

test("replace selects the next match first and then replaces the selected one; replace all does every one in a single undo step", () => {
  const e = make("<p>cat dog cat</p><p>cat</p>");
  e.commands.run("find.set", { query: "cat" });
  at(e, [0], 0);
  e.commands.run("find.replace", { with: "fox" });
  assert.equal(html(e), "<p>cat dog cat</p><p>cat</p>", "the first press only selects");
  e.commands.run("find.replace", { with: "fox" });
  assert.equal(html(e), "<p>fox dog cat</p><p>cat</p>");
  assert.equal(e.selection.focus.offset, 3, "the caret is after the new text");
  e.commands.run("find.replaceAll", { with: "bird" });
  assert.equal(html(e), "<p>fox dog bird</p><p>bird</p>");
  e.undo();
  assert.equal(html(e), "<p>fox dog cat</p><p>cat</p>", "one step");
});

test("replace all keeps the selection inside the shorter text (found by the property tests)", () => {
  const e = make("<p>aaa b</p>");
  e.setSelection({ anchor: { path: [0], offset: 1 }, focus: { path: [0], offset: 5 } });
  e.commands.run("find.set", { query: "a" });
  e.commands.run("find.replaceAll", { with: "" });
  assert.equal(html(e), "<p>&nbsp;b</p>");
  assert.deepEqual(e.selection, { anchor: { path: [0], offset: 1 }, focus: { path: [0], offset: 2 } });
});

test("replacing keeps the formatting of the text it replaces, and replacing with nothing deletes", () => {
  const e = make("<p>a <strong>cat</strong> b</p>");
  e.commands.run("find.set", { query: "cat" });
  e.commands.run("find.replaceAll", { with: "dog" });
  assert.equal(html(e), "<p>a <strong>dog</strong> b</p>");
  e.commands.run("find.set", { query: "dog" });
  e.commands.run("find.replaceAll", { with: "" });
  assert.equal(html(e), "<p>a&nbsp; b</p>");
});

test("the search is editor state that does not touch the document or the history, and read-only editors can search but not replace", () => {
  const e = createEngine({ doc: importHtml("<p>cat</p>"), platform: "other", readOnly: true, onWarning: () => undefined });
  e.use(find());
  assert.equal(e.commands.run("find.open"), true);
  assert.equal(e.commands.state("find.open").active, true);
  e.commands.run("find.set", { query: "cat" });
  assert.equal((e.commands.state("find.set").value as FindInfo).matches.length, 1);
  assert.equal(e.commands.run("find.next"), true);
  assert.equal(e.commands.run("find.replaceAll", { with: "x" }), false);
  assert.equal(e.canUndo, false);
  e.commands.run("find.close");
  assert.equal(e.commands.state("find.open").active, false);
});

test("the search follows the document: edits move and remove matches", () => {
  const e = make("<p>cat</p>");
  e.commands.run("find.set", { query: "cat" });
  const first = info(e);
  assert.equal(info(e), first, "the same object while nothing changed");
  e.apply("type", (doc, sel) => ({ doc: importHtml("<p>cat cat</p>"), selection: sel }));
  assert.equal(info(e).matches.length, 2);
});

const range = (e: ReturnType<typeof make>, path: Path, from: number, to: number) => e.setSelection({ anchor: { path, offset: from }, focus: { path, offset: to } });
const found = (e: ReturnType<typeof make>) => info(e).matches.map((m) => `${m.path.join(".")}:${m.from}-${m.to}`);

test("accent folding finds a letter with or without its accent, in either form of the accent, and is off unless asked", () => {
  const e = make("<p>Café cafe CAFÉ</p>");
  e.commands.run("find.set", { query: "cafe" });
  assert.deepEqual(found(e), ["0:5-9"], "off: only the plain word");
  e.commands.run("find.set", { foldAccents: true });
  assert.deepEqual(found(e), ["0:0-4", "0:5-9", "0:10-14"], "on: the accented words too, in either case");
  assert.equal(info(e).foldAccents, true);
  e.commands.run("find.set", { query: "café" });
  assert.equal(info(e).matches.length, 3, "the query's own accent does not matter either");
  e.commands.run("find.set", { matchCase: true, query: "Cafe" });
  assert.deepEqual(found(e), ["0:0-4"], "match case still tells Caf\u00e9 from cafe and CAF\u00c9");
  e.commands.run("find.set", { matchCase: false, query: "cafe" });
  e.commands.run("find.replaceAll", { with: "tea" });
  assert.equal(html(e), "<p>tea tea tea</p>");
});

test("accent folding takes a decomposed accent with its letter, and leaves letters that are not accented forms alone", () => {
  const e = make("<p>Café straße øre</p>");
  e.commands.run("find.set", { query: "café" });
  assert.equal(info(e).matches.length, 0, "off: a composed é is not a decomposed one");
  e.commands.run("find.set", { foldAccents: true });
  assert.deepEqual(found(e), ["0:0-5"], "on: the match takes the accent mark with its letter");
  e.commands.run("find.set", { query: "strasse" });
  assert.equal(info(e).matches.length, 0, "ß is not an accented s");
  e.commands.run("find.set", { query: "ore" });
  assert.equal(info(e).matches.length, 0, "ø is not an accented o");
  e.commands.run("find.set", { query: "e", wholeWord: true });
  assert.equal(info(e).matches.length, 0, "a whole-word search sees the accented letter as part of its word");
});

test("going past the last match wraps to the first, and past the first to the last, and `wraps` counts each time", () => {
  const e = make("<p>x one x two x</p>");
  e.commands.run("find.set", { query: "x" });
  assert.equal(info(e).wraps, 0);
  at(e, [0], 0);
  for (let i = 0; i < 3; i++) e.commands.run("find.next");
  assert.equal(info(e).index, 2);
  assert.equal(info(e).wraps, 0, "reaching the last match is not a wrap");
  e.commands.run("find.next");
  assert.equal(info(e).index, 0);
  assert.equal(info(e).wraps, 1, "next from the last wraps");
  e.commands.run("find.previous");
  assert.equal(info(e).index, 2);
  assert.equal(info(e).wraps, 2, "previous from the first wraps");
  e.commands.run("find.previous");
  assert.equal(info(e).wraps, 2, "an ordinary step does not");
});

test("a search can be limited to the selection: only what lies inside it is found and replaced, and the range follows the replaces", () => {
  const e = make("<p>cat cat cat cat</p><p>cat</p>");
  range(e, [0], 4, 11);
  e.commands.run("find.set", { query: "cat", inSelection: true });
  assert.equal(info(e).inSelection, true);
  assert.deepEqual(found(e), ["0:4-7", "0:8-11"]);
  e.commands.run("find.replaceAll", { with: "mouse" });
  assert.equal(html(e), "<p>cat mouse mouse cat</p><p>cat</p>");
  e.commands.run("find.set", { query: "mouse" });
  assert.deepEqual(found(e), ["0:4-9", "0:10-15"], "the range grew with the text, so both are still inside it");
  e.commands.run("find.set", { inSelection: false, query: "cat" });
  assert.equal(info(e).matches.length, 3, "off: the whole document again");
});

test("replacing one at a time inside the selection keeps the range, and a match across its edge is not inside", () => {
  const e = make("<p>cat cat cat</p>");
  range(e, [0], 0, 7);
  e.commands.run("find.set", { query: "cat", inSelection: true });
  at(e, [0], 0);
  e.commands.run("find.replace", { with: "a" });
  e.commands.run("find.replace", { with: "a" });
  assert.equal(html(e), "<p>a cat cat</p>");
  assert.deepEqual(found(e), ["0:2-5"], "the range ends where it did, shifted by the shorter text");
  range(e, [0], 0, 4);
  e.commands.run("find.set", { inSelection: true });
  assert.deepEqual(found(e), ["0:2-5"], "switching it on while it holds keeps the range it has");
  e.commands.run("find.set", { inSelection: false });
  e.commands.run("find.set", { inSelection: true });
  assert.equal(info(e).matches.length, 0, "taken again from the new selection: cat at 2-5 reaches past a range that ends at 4");
});

test("a search limited to the selection ends when the document is edited, and cannot start without a selected range", () => {
  const e = make("<p>cat cat cat</p>");
  at(e, [0], 3);
  e.commands.run("find.set", { query: "cat", inSelection: true });
  assert.equal(info(e).inSelection, false, "a caret is no range");
  assert.equal(info(e).matches.length, 3);
  range(e, [0], 4, 7);
  e.commands.run("find.set", { inSelection: true });
  assert.equal(info(e).matches.length, 1);
  at(e, [0], 0);
  e.commands.run("text.insert", { text: "!" });
  assert.equal(info(e).inSelection, false, "typing moved the text under the range, so the range is dropped");
  assert.equal(info(e).matches.length, 3);
});
