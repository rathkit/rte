import assert from "node:assert/strict";
import { test } from "node:test";
import { importHtml } from "../import.ts";
import { type Doc, inlineText } from "../model.ts";
import { ops } from "../ops.ts";
import { caret, getContent, setContent } from "../path.ts";
import { createReconciler } from "./reconcile.ts";

// An edit that leaves every reference and every note as it was (typing, mostly) must be settled by looking at the block it changed,
// not by going through the whole document again: with thousands of notes that was a cost on every keystroke.
const N = 4000;
const html = Array.from({ length: N }, (_, i) => `<p>Paragraph ${i}<sup data-note="n${i + 1}"></sup></p>`).join("");

/** A reconciler whose reads of the document are counted: how many blocks `noteIds` was asked about. */
const counting = () => {
  const seen = { blocks: 0 };
  const reconcile = createReconciler({ ...ops, noteIds: (doc: Doc) => { seen.blocks += doc.blocks.length; return ops.noteIds(doc); } });
  return { reconcile, seen };
};
const sel = caret({ path: [0], offset: 0 });
/** The document settled: put right once, and then seen to need nothing, which is what the reconciler remembers. */
const settle = (reconcile: ReturnType<typeof createReconciler>): Doc => reconcile(reconcile(importHtml(html), sel).doc, sel).doc;
const texts = (doc: Doc, i: number): string => inlineText(getContent(doc, [i]));

test("typing in a paragraph, after the document is settled, does not look at the other blocks", () => {
  const { reconcile, seen } = counting();
  const settled = settle(reconcile);
  assert.equal(settled.blocks.length, N + 1, "the paragraphs and the notes list");
  const typed = setContent(settled, [N / 2], [{ type: "text", text: "changed", marks: [] }, ...getContent(settled, [N / 2]).filter((n) => n.type === "note")]);
  seen.blocks = 0;
  const result = reconcile(typed, sel);
  assert.equal(result.doc, typed, "nothing to put right: the same document comes back");
  assert.ok(seen.blocks <= 2, `${seen.blocks} blocks were read`);
  assert.equal(texts(result.doc, N / 2).startsWith("changed"), true);
});

test("typing inside a note keeps the list as it is without going through the document", () => {
  const { reconcile, seen } = counting();
  const settled = settle(reconcile);
  const list = settled.blocks[N];
  assert.ok(list && ops.isNotes(list));
  const items = list.items.map((item, i) => (i === 7 ? { ...item, content: [{ type: "text" as const, text: "a note", marks: [] }] } : item));
  const typed: Doc = { blocks: [...settled.blocks.slice(0, N), { ...list, items }] };
  seen.blocks = 0;
  const result = reconcile(typed, sel);
  assert.equal(result.doc, typed);
  assert.ok(seen.blocks <= 2, `${seen.blocks} blocks were read`);
});

test("a reference added or taken away still puts the notes right, whatever came before", () => {
  const { reconcile } = counting();
  const settled = settle(reconcile);
  const noteCount = (doc: Doc): number => doc.blocks.reduce((sum, b) => sum + (ops.isNotes(b) ? b.items.length : 0), 0);
  const removed = reconcile(setContent(settled, [10], [{ type: "text", text: "no note here", marks: [] }]), sel).doc;
  assert.equal(noteCount(removed), N - 1);
  const added = reconcile(setContent(removed, [10], [{ type: "text", text: "again", marks: [] }, { type: "note", id: "n11" }]), sel).doc;
  assert.equal(noteCount(added), N);
  const more = reconcile(setContent(added, [3], [...getContent(added, [3]), { type: "note", id: "n99999" }]), sel).doc;
  assert.equal(noteCount(more), N + 1, "a new reference gets a note");
});
