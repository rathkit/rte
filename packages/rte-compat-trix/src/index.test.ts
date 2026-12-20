import assert from "node:assert/strict";
import { test } from "node:test";
import { FakeEl, fakePage } from "../../rte-compat-core/src/fakes.test.ts";
import { compat } from "./index.ts";

const quiet = { onFinding: () => undefined };

test("attributes come to a plan, and a custom toolbar is refused", () => {
  const plan = compat.plan({ placeholder: "Write", autofocus: true, disabled: true, toolbar: "mine", config: { dompurify: {} } }, quiet);
  assert.deepEqual([plan.placeholder, plan.autofocus, plan.disabled], ["Write", true, true]);
  assert.equal(plan.findings.find((f) => f.name === "toolbar")?.fit, "refused");
  assert.equal(plan.findings.find((f) => f.name === "config.dompurify")?.fit, "refused");
});

test("methods reach the editor", () => {
  fakePage([]);
  const runs: unknown[][] = [];
  const s = compat.mount(new FakeEl() as never, {}, quiet) as any;
  s.element.editor = { commands: { run: (c: string, a: unknown) => { runs.push([c, a]); return true; }, state: () => ({ active: false }) } };
  s.insertString("hi"); s.undo(); s.activateAttribute("bold"); s.activateAttribute("href", "https://e.test"); s.activateAttribute("heading1"); s.increaseNestingLevel();
  assert.deepEqual(runs, [["text.insert", { text: "hi" }], ["history.undo", undefined], ["format.bold", undefined], ["link.set", { href: "https://e.test", newTab: false }], ["block.heading", 1], ["block.indent", undefined]]);
  assert.throws(() => s.activateAttribute("underline"), /Trix attribute/);
});

test("events follow ours", () => {
  fakePage([]);
  const got: string[] = [];
  const s = compat.mount(new FakeEl() as never, {}, quiet) as any;
  s.on("trix-change", () => got.push("change"));
  s.on("trix-focus", () => got.push("focus"));
  s.element.fire("rte-change", { html: "" });
  s.element.fire("rte-focus", {});
  assert.deepEqual(got, ["change", "focus"]);
});
