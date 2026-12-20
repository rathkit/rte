import assert from "node:assert/strict";
import { test } from "node:test";
import { FakeEl, fakePage } from "../../rte-compat-core/src/fakes.test.ts";
import { compat, htmlFromNodes } from "./index.ts";

const quiet = { onFinding: () => undefined };

test("a value of nodes becomes HTML", () => {
  assert.equal(htmlFromNodes([{ type: "h2", children: [{ text: "T" }] }, { type: "p", children: [{ text: "a<b", bold: true }, { type: "a", url: "https://e.test", children: [{ text: "x" }] }] }]), '<h2>T</h2><p><strong>a&lt;b</strong><a href="https://e.test">x</a></p>');
});

test("options come to a plan", () => {
  assert.equal(compat.plan({ value: [{ type: "p", children: [{ text: "hi" }] }], placeholder: "Write", readOnly: true, plugins: [] }, quiet).html, "<p>hi</p>");
  const plan = compat.plan({ value: "<p>x</p>", plugins: [], maxLength: 10 }, quiet);
  assert.deepEqual([plan.html, plan.maxlength], ["<p>x</p>", 10]);
  assert.equal(plan.findings.find((f) => f.name === "plugins")?.fit, "refused");
});

test("transforms and queries reach the editor, and onChange gets the value", () => {
  fakePage([]);
  const runs: unknown[][] = [];
  const seen: unknown[] = [];
  const p = compat.mount(new FakeEl() as never, { onChange: (e: unknown) => seen.push(e) }, quiet) as any;
  p.element.editor = { commands: { run: (c: string, a: unknown) => { runs.push([c, a]); return true; }, state: () => ({ active: true }) } };
  p.tf.toggleMark("bold"); p.tf.insertText("hi"); p.tf.insert.link({ createLinkNodeOptions: { url: "https://e.test" } });
  assert.deepEqual(runs, [["format.bold", undefined], ["text.insert", { text: "hi" }], ["link.set", { href: "https://e.test", newTab: false }]]);
  assert.equal(p.api.hasMark("italic"), true);
  assert.throws(() => p.tf.toggleMark("color"), /Plate mark/);
  p.tf.setValue("<p>a</p>");
  assert.equal(p.api.string(), "a\n");
  p.element.fire("rte-change", { html: "" });
  assert.deepEqual(seen, [{ value: [{ type: "p", children: [{ text: "a" }] }] }]);
});
