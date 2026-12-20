import assert from "node:assert/strict";
import { test } from "node:test";
import { FakeEl, fakePage } from "../../rte-compat-core/src/fakes.test.ts";
import { compat } from "./index.ts";

const quiet = { onFinding: () => undefined };

test("options: placeholder, focus, spellCheck, toolbar and callbacks come to a plan", () => {
  const seen: unknown[] = [];
  const plan = compat.plan({ placeholder: "Write", focus: true, spellCheck: false, toolbar: [["style", ["bold", "italic"]], ["font", ["fontname", "strikethrough"]], ["insert", ["link", "picture"]]], height: 300, callbacks: { onChange: (h: unknown) => seen.push(h) } }, quiet);
  assert.deepEqual([plan.placeholder, plan.autofocus, plan.spellcheck], ["Write", true, false]);
  assert.equal(plan.layout, "bold italic | strike | link image");
  assert.equal(plan.on.onChange?.length, 1);
  assert.equal(plan.findings.find((f) => f.name === "height")?.fit, "ignored");
});

test("methods through an instance reach the editor", () => {
  fakePage([]);
  const note = (...a: unknown[]) => runs.push(a);
  const runs: unknown[][] = [];
  const s = compat.mount(new FakeEl() as never, {}, quiet) as any;
  s.element.editor = { commands: { run: (c: string, a: unknown) => { note(c, a); return true; }, state: () => undefined }, paste: (d: unknown) => note("paste", d) };
  s.element.value = "<p>x</p>";
  assert.equal(s.call("code"), "<p>x</p>");
  s.call("code", "<p>y</p>");
  assert.equal(s.element.value, "<p>y</p>");
  s.call("bold"); s.call("formatH2"); s.call("justifyFull"); s.call("createLink", { url: "https://e.test", isNewWindow: true }); s.call("insertText", "hi");
  assert.deepEqual(runs, [["format.bold", undefined], ["block.heading", 2], ["block.align", "justify"], ["link.set", { href: "https://e.test", newTab: true }], ["text.insert", { text: "hi" }]]);
  assert.equal(s.call("isEmpty"), false);
  s.call("reset");
  assert.equal(s.call("isEmpty"), true);
});

test("callbacks follow our events, and key events are refused", () => {
  fakePage([]);
  const got: unknown[][] = [];
  const s = compat.mount(new FakeEl() as never, { callbacks: { onChange: (...a: unknown[]) => got.push(a), onFocus: () => got.push(["focus"]), onKeyup: () => undefined } }, quiet) as any;
  s.element.fire("rte-change", { html: "<p>a</p>" });
  s.element.fire("rte-focus", {});
  assert.deepEqual(got, [["<p>a</p>", undefined], ["focus"]]);
  assert.equal(compat.coverage.events.find((e) => e.name === "onKeyup")?.fit, "refused");
});
