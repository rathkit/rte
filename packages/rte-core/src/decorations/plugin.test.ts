import assert from "node:assert/strict";
import { test } from "node:test";
import { createEngine } from "../core.ts";
import { deleteSelection, insertText } from "../edit.ts";
import { importHtml } from "../import.ts";
import { caret, type Pos, type Selection } from "../path.ts";
import type { ViewHost } from "../plugin.ts";
import type { Warning } from "../warning.ts";
import { decorations, type Decorations } from "./plugin.ts";

const at = (offset: number, block = 0): Pos => ({ path: [block], offset });
const range = (from: number, to: number): Selection => ({ anchor: at(from), focus: at(to) });
const span = (from: number, to: number) => ({ from: at(from), to: at(to) });

function make(html = "<p>one two three</p>", marks: Decorations = decorations()) {
  const warnings: Warning[] = [];
  const engine = createEngine({ doc: importHtml(html), platform: "other", onWarning: (w) => warnings.push(w) });
  engine.use(marks);
  const layer = marks.layer("comments");
  const type = (offset: number, value: string) => engine.apply("insert", (doc) => insertText(doc, caret(at(offset)), value));
  const remove = (from: number, to: number) => engine.apply("cut", (doc) => deleteSelection(doc, range(from, to)));
  return { engine, marks, layer, type, remove, warnings };
}
const turn = () => new Promise((done) => setTimeout(done, 0));

test("set, get, at and delete", () => {
  const { layer } = make();
  assert.equal(layer.set("c1", at(4), at(7)), true);
  assert.deepEqual(layer.get("c1"), span(4, 7));
  assert.deepEqual([3, 4, 7, 8].map((o) => layer.at(at(o))), [[], ["c1"], ["c1"], []]);
  assert.equal(layer.delete("c1"), true);
  assert.equal(layer.delete("c1"), false);
  assert.equal(layer.get("c1"), null);
});

test("ends given backwards are put in order; an empty or outside range is refused", () => {
  const { layer } = make();
  assert.equal(layer.set("c1", at(7), at(4)), true);
  assert.deepEqual(layer.get("c1"), span(4, 7));
  assert.equal(layer.set("c2", at(4), at(4)), false);
  assert.equal(layer.set("c2", at(0), at(99)), false);
  assert.equal(layer.set("c2", at(0, 5), at(1, 5)), false);
  assert.equal(layer.get("c2"), null);
});

test("get right after an edit gives the new position, without waiting", () => {
  const { layer, type } = make();
  layer.set("c1", at(4), at(7));
  type(0, "X ");
  assert.deepEqual(layer.get("c1"), span(6, 9));
});

test("undo puts it exactly where it was, and redo where it went", () => {
  const { engine, layer, type } = make();
  layer.set("c1", at(4), at(7));
  type(5, "XX");
  assert.deepEqual(layer.get("c1"), span(4, 9));
  engine.undo();
  assert.deepEqual(layer.get("c1"), span(4, 7));
  engine.redo();
  assert.deepEqual(layer.get("c1"), span(4, 9));
});

test("deleting all its text loses it, and undo brings it back", () => {
  const { engine, layer, remove } = make();
  layer.set("c1", at(4), at(7));
  remove(3, 8);
  assert.equal(layer.get("c1"), null);
  assert.equal(layer.save("c1"), null);
  assert.deepEqual(layer.at(at(3)), []);
  engine.undo();
  assert.deepEqual(layer.get("c1"), span(4, 7));
});

test("an id the app deleted stays deleted after undo", () => {
  const { engine, layer, type } = make();
  layer.set("c1", at(4), at(7));
  type(0, "X");
  assert.ok(layer.get("c1"));
  layer.delete("c1");
  engine.undo();
  assert.equal(layer.get("c1"), null);
});

test("one set after an edit is mapped back by undo, not dropped, and one set again is not overruled by an older version", () => {
  const { engine, layer, type } = make();
  layer.set("c1", at(0), at(3));
  type(0, "X ");
  layer.set("c1", at(6), at(9));
  layer.set("c2", at(10), at(15));
  engine.undo();
  assert.deepEqual(layer.get("c1"), span(4, 7));
  assert.deepEqual(layer.get("c2"), span(8, 13));
});

test("subscribers hear of what edits moved, once per turn, and not of their own calls", async () => {
  const { layer, type } = make();
  const heard: (readonly string[])[] = [];
  const stop = layer.subscribe((changed) => heard.push(changed));
  layer.set("c1", at(4), at(7));
  layer.set("c2", at(0), at(3));
  await turn();
  assert.deepEqual(heard, []);
  type(3, "!");
  type(3, "!");
  await turn();
  assert.deepEqual(heard, [["c1"]]);
  stop();
  type(0, "!");
  await turn();
  assert.equal(heard.length, 1);
});

test("the same content set as a new document keeps it", () => {
  const { engine, layer } = make();
  layer.set("c1", at(4), at(7));
  engine.setDocument(importHtml("<p>one two three</p>"));
  assert.deepEqual(layer.get("c1"), span(4, 7));
});

test("what is saved is restored in another editor; restoring words that are gone changes nothing", () => {
  const first = make();
  first.layer.set("c1", at(4), at(7));
  const saved = first.layer.save("c1");
  assert.ok(saved);
  const second = make("<p>one two three</p>");
  assert.equal(second.layer.restore("c1", saved), true);
  assert.deepEqual(second.layer.get("c1"), span(4, 7));
  const third = make("<p>nothing alike</p>");
  third.layer.set("c1", at(0), at(7));
  assert.equal(third.layer.restore("c1", saved), false);
  assert.deepEqual(third.layer.get("c1"), span(0, 7));
});

test("layers keep their own ids, a layer is the same object each time, and a name that cannot be a highlight name is refused", () => {
  const { marks, layer } = make();
  layer.set("c1", at(0), at(3));
  assert.equal(marks.layer("other").get("c1"), null);
  assert.equal(marks.layer("comments"), layer);
  for (const name of ["", "two words", "1st", "a)b"]) assert.throws(() => marks.layer(name), name);
});

test("before the plugin is added nothing can be set; a second editor is refused and the first keeps working", () => {
  const marks = decorations();
  assert.equal(marks.layer("comments").set("c1", at(0), at(1)), false);
  const first = make("<p>one two three</p>", marks);
  first.layer.set("c1", at(4), at(7));
  const second = make("<p>other</p>", marks);
  assert.equal(second.warnings[0]?.code, "plugin-failed");
  first.type(0, "X ");
  assert.deepEqual(first.layer.get("c1"), span(6, 9));
});

test("in the page, what was selected and where the caret went decide which of two equal words it stays on", () => {
  const { engine, marks, layer } = make("<p>the cat</p>");
  const stop = marks.view?.({ engine, highlight: () => undefined } as unknown as ViewHost);
  layer.set("c1", at(0), at(3));
  engine.setSelection(caret(at(0)));
  engine.apply("type", (doc, sel) => insertText(doc, sel, "the "));
  assert.deepEqual(layer.get("c1"), span(4, 7));
  stop?.();
});

test("an app reading highlights as the editor changes does not change where they land", () => {
  const marks = decorations();
  const engine = createEngine({ doc: importHtml("<p>a cat sat</p>"), platform: "other" });
  engine.use(marks);
  const layer = marks.layer("comments");
  // As `editor.on("selection")` does: told inside the change, before the plugin's own page part.
  engine.onTransaction(() => { layer.at(engine.selection.focus); });
  marks.view?.({ engine, highlight: () => undefined } as unknown as ViewHost);
  layer.set("c1", at(2), at(5));
  engine.setSelection(range(2, 5));
  engine.apply("type", (doc, sel) => insertText(doc, sel, "that"));
  assert.equal(layer.get("c1"), null);
});
