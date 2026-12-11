// Where an uploaded image goes: where the file was dropped or chosen, however the document changed while it was sent.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createEngine } from "../core.ts";
import { deleteSelection, insertText } from "../edit.ts";
import { exportHtml } from "../export.ts";
import { importHtml } from "../import.ts";
import { caret } from "../path.ts";
import { images } from "./plugin.ts";

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const fileOf = (name = "a.png"): File => { const b = new Uint8Array(40); b.set(PNG); return new File([b as never], name, { type: "image/png" }); };
const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
const IMG = '<img src="https://example.test/a.png">';

const setup = (html: string) => {
  const waiting: ((url: string) => void)[] = [];
  const rejected: string[] = [];
  const engine = createEngine({ onWarning: () => undefined });
  engine.use(images({ upload: () => new Promise((resolve) => { waiting.push((url) => resolve({ url })); }), onImageRejected: (i) => rejected.push(i.reason) }));
  engine.setDocument(importHtml(html));
  const html$ = () => exportHtml(engine.document);
  const finish = async (n = 0) => { waiting[n]?.("https://example.test/a.png"); await tick(); };
  const type = (path: number[], offset: number, value: string) => engine.apply("type", (doc, sel) => insertText(doc, caret({ path, offset }), value).doc ? insertText(doc, caret({ path, offset }), value) : { doc, selection: sel });
  return { engine, waiting, rejected, html: html$, finish, type };
};

test("an image goes in where the file was chosen, not where the caret is when it arrives", async () => {
  const t = setup("<p>one</p><p>two three</p>");
  t.engine.setSelection(caret({ path: [1], offset: 3 }));
  t.engine.commands.run("image.upload", { file: fileOf() });
  await tick();
  t.engine.setSelection(caret({ path: [0], offset: 1 }));
  await t.finish();
  assert.equal(t.html(), `<p>one</p><p>two${IMG} three</p>`);
  assert.deepEqual(t.engine.selection.focus, { path: [0], offset: 1 }, "the person's own caret stays where it was");
});

test("typing before the place, in the same paragraph or another, moves it along", async () => {
  const t = setup("<p>one</p><p>two three</p>");
  t.engine.setSelection(caret({ path: [1], offset: 3 }));
  t.engine.commands.run("image.upload", { file: fileOf() });
  await tick();
  t.type([1], 0, "XY");
  t.type([0], 0, "ab");
  await t.finish();
  assert.equal(t.html(), `<p>abone</p><p>XYtwo${IMG} three</p>`);
});

test("typing after the place leaves it alone", async () => {
  const t = setup("<p>one two</p>");
  t.engine.setSelection(caret({ path: [0], offset: 3 }));
  t.engine.commands.run("image.upload", { file: fileOf() });
  await tick();
  t.type([0], 7, "!!");
  await t.finish();
  assert.equal(t.html(), `<p>one${IMG} two!!</p>`);
});

test("a paragraph before it is deleted: the place moves up", async () => {
  const t = setup("<p>one</p><p>two</p>");
  t.engine.setSelection(caret({ path: [1], offset: 1 }));
  t.engine.commands.run("image.upload", { file: fileOf() });
  await tick();
  t.engine.apply("delete", (doc) => deleteSelection(doc, { anchor: { path: [0], offset: 0 }, focus: { path: [1], offset: 0 } }));
  await t.finish();
  assert.match(t.html(), new RegExp(`^<p>.*${IMG}.*</p>$`));
  assert.equal(t.html().includes("one"), false);
});

test("its paragraph is deleted: the image goes in at the caret", async () => {
  const t = setup("<p>one</p><p>two</p><p>three</p>");
  t.engine.setSelection(caret({ path: [1], offset: 1 }));
  t.engine.commands.run("image.upload", { file: fileOf() });
  await tick();
  t.engine.apply("delete", (doc) => deleteSelection(doc, { anchor: { path: [0], offset: 3 }, focus: { path: [1], offset: 3 } }));
  t.engine.setSelection(caret({ path: [1], offset: 2 }));
  await t.finish();
  assert.equal(t.html(), `<p>one</p><p>th${IMG}ree</p>`);
});

test("a place inside a code block gets no image, and it is reported", async () => {
  const t = setup("<pre>code</pre><p>x</p>");
  t.engine.setSelection(caret({ path: [0], offset: 2 }));
  t.engine.commands.run("image.upload", { file: fileOf() });
  await tick();
  await t.finish();
  assert.equal(t.html(), "<pre>code</pre><p>x</p>");
  assert.deepEqual(t.rejected, ["unsupported"]);
});

test("undo while the file is sent does not break the place", async () => {
  const t = setup("<p>one two</p>");
  t.type([0], 0, "ab");
  t.engine.setSelection(caret({ path: [0], offset: 5 }));
  t.engine.commands.run("image.upload", { file: fileOf() });
  await tick();
  t.engine.undo();
  await t.finish();
  assert.equal(t.html(), `<p>one${IMG} two</p>`);
});

test("files started at one place go in one after the other", async () => {
  const t = setup("<p>one two</p>");
  t.engine.setSelection(caret({ path: [0], offset: 3 }));
  t.engine.commands.run("image.upload", { file: fileOf("a.png") });
  t.engine.commands.run("image.upload", { file: fileOf("b.png") });
  await tick();
  await t.finish(0);
  await t.finish(1);
  assert.equal(t.html(), `<p>one${IMG}${IMG} two</p>`);
});

test("dropped files do not hold the drop up: SVG goes in at once, a PNG when it arrives", async () => {
  const t = setup("<p>one</p>");
  const { svg } = await import("../svg/plugin.ts");
  t.engine.use(svg());
  t.engine.setSelection(caret({ path: [0], offset: 3 }));
  const bytes = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"><rect width="4" height="4"/></svg>');
  const svgFile = { name: "a.svg", type: "image/svg+xml", size: bytes.length, slice: () => svgFile, arrayBuffer: async () => bytes.buffer, text: async () => new TextDecoder().decode(bytes) };
  const blocks = await t.engine.fileHandlers[0]?.([fileOf() as never, svgFile as never]);
  assert.equal(blocks?.length, 1, "only the SVG is ready");
  assert.equal(t.waiting.length, 1, "the PNG is on its way");
  await t.finish();
  assert.equal(t.html(), `<p>one${IMG}</p>`);
});
