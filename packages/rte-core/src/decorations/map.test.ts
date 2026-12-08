import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteBackward, deleteSelection, insertText, splitBlock } from "../edit.ts";
import { importHtml } from "../import.ts";
import { inlineText, type Block, type Doc, type Table } from "../model.ts";
import { caret, containerPaths, getContent, pathKey, type EditResult, type Pos, type Selection } from "../path.ts";
import { mapSpans, type EditHint, type Span } from "./map.ts";

/** A document from HTML whose highlight is written as [ and ]. */
function marked(html: string): { doc: Doc; span: Span } {
  const raw = importHtml(html);
  let from: Pos | undefined;
  let to: Pos | undefined;
  for (const path of containerPaths(raw)) {
    const text = inlineText(getContent(raw, path));
    const open = text.indexOf("[");
    const close = text.indexOf("]");
    if (open >= 0) from = { path, offset: open };
    if (close >= 0) to = { path, offset: close - (open >= 0 ? 1 : 0) };
  }
  assert.ok(from && to, "the test HTML marks both ends");
  return { doc: importHtml(html.replace(/[[\]]/g, "")), span: { from, to } };
}

/** The words a span covers, paragraphs joined by a bar; null when it is lost. */
function words(doc: Doc, span: Span | null | undefined): string | null {
  if (!span) return null;
  const paths = containerPaths(doc);
  const first = paths.findIndex((p) => pathKey(p) === pathKey(span.from.path));
  const last = paths.findIndex((p) => pathKey(p) === pathKey(span.to.path));
  return paths.slice(first, last + 1).map((path, i) => {
    const text = inlineText(getContent(doc, path));
    return text.slice(i === 0 ? span.from.offset : 0, i === last - first ? span.to.offset : text.length);
  }).join("|");
}

const at = (block: number, offset: number): Pos => ({ path: [block], offset });
const range = (from: Pos, to: Pos): Selection => ({ anchor: from, focus: to });
/** Applies an edit the way a person makes one: the mapper is told what was selected and where the caret ended. */
function typed(html: string, sel: Selection, edit: (doc: Doc, sel: Selection) => EditResult): { doc: Doc; span: Span | null | undefined; words: string | null } {
  const { doc, span } = marked(html);
  const result = edit(doc, sel);
  const hint: EditHint = { selection: sel, caret: result.selection.focus };
  const [mapped] = mapSpans(doc, result.doc, [span], hint);
  return { doc: result.doc, span: mapped, words: words(result.doc, mapped) };
}
function changed(html: string, change: (doc: Doc) => Doc): { doc: Doc; span: Span | null | undefined; words: string | null } {
  const { doc, span } = marked(html);
  const next = change(doc);
  const [mapped] = mapSpans(doc, next, [span]);
  return { doc: next, span: mapped, words: words(next, mapped) };
}

const sentence = "<p>one [two] three</p>";
const type = (value: string) => (doc: Doc, sel: Selection) => insertText(doc, sel, value);

test("typing inside grows it", () => assert.equal(typed(sentence, caret(at(0, 5)), type("X")).words, "tXwo"));
test("deleting inside shrinks it", () => assert.equal(typed(sentence, caret(at(0, 6)), deleteBackward).words, "to"));
test("typing right before does not grow it", () => assert.equal(typed(sentence, caret(at(0, 4)), type("X")).words, "two"));
test("typing right after does not grow it", () => assert.equal(typed(sentence, caret(at(0, 7)), type("X")).words, "two"));
test("typing the same word before it keeps it on the original", () => assert.equal(typed("<p>[the] cat</p>", caret(at(0, 0)), type("the ")).span?.from.offset, 4));
test("a split inside spans both parts", () => assert.equal(typed(sentence, caret(at(0, 5)), splitBlock).words, "t|wo"));
test("a join inside spans both parts", () => assert.equal(typed("<p>[one</p><p>two]</p>", caret(at(1, 0)), deleteBackward).words, "onetwo"));

test("a moved block carries it", () => {
  const moved = changed("<p>a</p><p>[bee]</p>", (doc) => ({ ...doc, blocks: [doc.blocks[1] as Block, doc.blocks[0] as Block] }));
  assert.equal(moved.words, "bee");
  assert.deepEqual(moved.span?.from.path, [0]);
});

test("cut words are lost", () => assert.equal(typed(sentence, range(at(0, 4), at(0, 7)), deleteSelection).words, null));
test("typing over the selected words loses it, even when the new word shares letters", () => assert.equal(typed("<p>a [cat] sat</p>", range(at(0, 2), at(0, 5)), type("that")).words, null));

test("two changes at once keep the text between them", () => {
  const result = changed("<p>x one [middle] two x</p>", (doc) => {
    const first = insertText(doc, range(at(0, 2), at(0, 5)), "uno").doc;
    return insertText(first, range(at(0, 13), at(0, 16)), "dos").doc;
  });
  assert.equal(result.words, "middle");
});

test("deleting the middle paragraph keeps the ends", () => {
  assert.equal(changed("<p>[aaa</p><p>bbb</p><p>ccc]</p>", (doc) => ({ ...doc, blocks: [doc.blocks[0] as Block, doc.blocks[2] as Block] })).words, "aaa|ccc");
});

test("the same document read again keeps it", () => assert.equal(changed("<p>a [word] here</p>", () => importHtml("<p>a word here</p>")).words, "word"));
test("a new document with another block changed keeps it", () => assert.equal(changed("<p>keep [this]</p><p>old</p>", () => importHtml("<p>keep this</p><p>new</p>")).words, "this"));

test("a table row added above moves it with its cell", () => {
  const result = changed("<table><tbody><tr><td>[cell]</td></tr></tbody></table>", (doc) => {
    const table = doc.blocks[0] as Table;
    const added = (importHtml("<table><tbody><tr><td>new</td></tr></tbody></table>").blocks[0] as Table).rows[0] as Table["rows"][number];
    return { ...doc, blocks: [{ ...table, rows: [added, ...table.rows] }] };
  });
  assert.equal(result.words, "cell");
  assert.deepEqual(result.span?.from.path, [0, 1, 0, 0]);
});

test("one paragraph object used twice: it stays in the copy it was on", () => {
  const p = importHtml("<p>same</p>").blocks[0] as Block;
  const one = (html: string) => importHtml(html).blocks[0] as Block;
  const before: Doc = { ...importHtml(""), blocks: [one("<p>head</p>"), p, p, one("<p>tail</p>")] };
  const after: Doc = { ...before, blocks: [one("<p>head!</p>"), p, p, one("<p>tail!</p>")] };
  const [mapped] = mapSpans(before, after, [{ from: at(1, 0), to: at(1, 4) }]);
  assert.deepEqual(mapped, { from: at(1, 0), to: at(1, 4) });
});

/** mulberry32: a small seeded generator. */
const random = (seed: number): (() => number) => () => {
  let t = (seed += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

test("after random edits a highlight never begins or ends on a character it was not put on, nor takes in an old one from outside", () => {
  const envSeed = process.env["RTE_PROPERTY_SEED"];
  const seeds = envSeed ? [Number(envSeed)] : Array.from({ length: 300 }, (_, i) => i + 1);
  for (const seed of seeds) {
    const rnd = random(seed);
    const pick = (n: number) => Math.floor(rnd() * n);
    // Every character is different, so a survivor can only be itself.
    let next = 0x4e00;
    const fresh = (n: number) => Array.from({ length: n }, () => String.fromCharCode(next++)).join("");
    const start = importHtml(Array.from({ length: 1 + pick(4) }, () => `<p>${fresh(3 + pick(12))}</p>`).join(""));
    const original = new Set(containerPaths(start).flatMap((p) => [...inlineText(getContent(start, p))]));
    const anyPos = (doc: Doc): Pos => {
      const paths = containerPaths(doc);
      const path = paths[pick(paths.length)] as Pos["path"];
      return { path, offset: pick(inlineText(getContent(doc, path)).length + 1) };
    };
    const ordered = (a: Pos, b: Pos): Span => ((a.path[0] as number) - (b.path[0] as number) || a.offset - b.offset) <= 0 ? { from: a, to: b } : { from: b, to: a };
    const span = ordered(anyPos(start), anyPos(start));
    const inside = new Set((words(start, span) ?? "").replace(/\|/g, ""));
    if (inside.size === 0) continue;
    let doc = start;
    for (let step = 1 + pick(3); step > 0; step--) {
      const a = anyPos(doc);
      const kind = pick(4);
      if (kind === 0) doc = insertText(doc, caret(a), fresh(1 + pick(5))).doc;
      else if (kind === 1) doc = splitBlock(doc, caret(a)).doc;
      else if (kind === 2) doc = deleteBackward(doc, caret(a)).doc;
      else { const s = ordered(a, anyPos(doc)); doc = deleteSelection(doc, { anchor: s.from, focus: s.to }).doc; }
    }
    const [mapped] = mapSpans(start, doc, [span]);
    const got = (words(doc, mapped) ?? "").replace(/\|/g, "");
    if (!mapped) continue;
    assert.ok(inside.has(got[0] as string), `seed ${seed}: begins on a character it was not put on`);
    assert.ok(inside.has(got[got.length - 1] as string), `seed ${seed}: ends on a character it was not put on`);
    assert.deepEqual([...got].filter((c) => original.has(c) && !inside.has(c)), [], `seed ${seed}: took in old text from outside`);
  }
});

test("a word replaced by one that shares letters loses it, with nothing to say what was selected", () => {
  assert.equal(changed("<p>a [cat] sat</p>", () => importHtml("<p>a that sat</p>")).words, null);
  assert.equal(changed("<p>dear [Smith] hello</p>", () => importHtml("<p>dear Ksmith hello</p>")).words, null);
  assert.equal(changed("<p>x one a [cat] sat two x</p>", () => importHtml("<p>x uno a that sat dos x</p>")).words, null);
  assert.equal(changed("<p>the [colour] red</p>", () => importHtml("<p>the color red</p>")).words, "color");
});

test("text without spaces between words keeps what a replacement beside it did not touch", () => {
  assert.equal(changed("<p>他们[昨天晚上]回家了</p>", () => importHtml("<p>我们昨天晚上回家了</p>")).words, "昨天晚上");
});

test("a change in every one of many paragraphs keeps highlights on the words it did not touch", () => {
  const page = (word: string, extra = "") => importHtml(`${extra}${Array.from({ length: 300 }, (_, i) => `<p>row ${i}: the ${word} of the sky</p>`).join("")}`);
  const before = page("colour");
  const sky = (doc: Doc, block: number): Span => {
    const offset = inlineText(getContent(doc, [block])).indexOf("the sky");
    return { from: at(block, offset), to: at(block, offset + 7) };
  };
  const after = page("hue");
  const mapped = mapSpans(before, after, [sky(before, 0), sky(before, 150), sky(before, 299)]);
  assert.deepEqual(mapped.map((span) => words(after, span)), ["the sky", "the sky", "the sky"]);
});

test("paragraphs left as they were keep their highlights however much else is new", () => {
  const rows = Array.from({ length: 300 }, (_, i) => `<p>entry number ${i}</p>`);
  const before = importHtml(`<p>old ${"a".repeat(900)}</p>${rows.join("")}<p>old ${"b".repeat(900)}</p>`);
  const after = importHtml(`<p>added</p><p>new ${"c".repeat(900)}</p>${rows.join("")}<p>new ${"d".repeat(900)}</p>`);
  const [mapped] = mapSpans(before, after, [{ from: at(151, 0), to: at(151, 5) }]);
  assert.deepEqual(mapped, { from: at(152, 0), to: at(152, 5) });
});
