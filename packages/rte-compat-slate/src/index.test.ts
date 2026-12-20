import assert from "node:assert/strict";
import { test } from "node:test";
import { FakeEl, fakePage } from "../../rte-compat-core/src/fakes.test.ts";
import { compat, htmlFromNodes } from "./index.ts";

const quiet = { onFinding: () => undefined };

test("a Slate value becomes HTML", () => {
  const html = htmlFromNodes([
    { type: "heading-one", children: [{ text: "T" }] },
    { type: "paragraph", children: [{ text: "a<b", bold: true }, { type: "link", url: "https://e.test", children: [{ text: "x" }] }] },
    { type: "bulleted-list", children: [{ type: "list-item", children: [{ text: "i" }] }] },
  ]);
  assert.equal(html, '<h1>T</h1><p><strong>a&lt;b</strong><a href="https://e.test">x</a></p><ul><li>i</li></ul>');
});

test("props come to a plan", () => {
  const plan = compat.plan({ value: [{ type: "paragraph", children: [{ text: "hi" }] }], placeholder: "Write", readOnly: true, renderLeaf: () => null }, quiet);
  assert.deepEqual([plan.html, plan.placeholder, plan.readOnly], ["<p>hi</p>", "Write", true]);
  assert.equal(plan.findings.find((f) => f.name === "renderLeaf")?.fit, "refused");
});

test("module calls take the instance and reach the editor", () => {
  fakePage([]);
  const runs: unknown[][] = [];
  const s = compat.mount(new FakeEl() as never, {}, quiet) as any;
  s.element.editor = { commands: { run: (c: string, a: unknown) => { runs.push([c, a]); return true; }, state: () => ({ active: false }) } };
  s.Editor.addMark(s, "bold", true); s.Editor.insertText(s, "hi"); s.HistoryEditor.undo(s);
  assert.deepEqual(runs, [["format.bold", undefined], ["text.insert", { text: "hi" }], ["history.undo", undefined]]);
  assert.throws(() => s.Editor.addMark(s, "color", "red"), /Slate mark/);
});

test("onChange gets a value of paragraphs", () => {
  fakePage([]);
  const seen: unknown[] = [];
  const s = compat.mount(new FakeEl() as never, { onChange: (v: unknown) => seen.push(v) }, quiet) as any;
  s.element.value = "<p>a</p><p>b</p>";
  s.element.fire("rte-change", { html: "" });
  assert.deepEqual(seen, [[{ type: "paragraph", children: [{ text: "a" }] }, { type: "paragraph", children: [{ text: "b" }] }]]);
});
