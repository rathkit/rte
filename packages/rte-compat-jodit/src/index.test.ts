import assert from "node:assert/strict";
import { test } from "node:test";
import { FakeEl, fakePage } from "../../rte-compat-core/src/fakes.test.ts";
import { compat } from "./index.ts";

const quiet = { onFinding: () => undefined };

test("options come to a plan", () => {
  const plan = compat.plan({ readonly: true, placeholder: "Write", buttons: "undo,redo,|,bold,font,|,link", limitChars: 40, theme: "dark", height: 300, uploader: { url: "/up" } }, quiet);
  assert.deepEqual([plan.readOnly, plan.placeholder, plan.maxlength, plan.layout, plan.scheme], [true, "Write", 40, "undo redo | bold | link", "dark"]);
  assert.equal(plan.findings.find((f) => f.name === "uploader")?.fit, "refused");
  assert.equal(compat.plan({ toolbar: false }, quiet).layout, false);
});

test("methods reach the editor", () => {
  fakePage([]);
  const runs: unknown[][] = [];
  const j = compat.mount(new FakeEl() as never, {}, quiet) as any;
  j.element.editor = { commands: { run: (c: string, a: unknown) => { runs.push([c, a]); return true; }, state: () => undefined } };
  j.setEditorValue("<p>a</p>");
  assert.equal(j.getEditorValue(), "<p>a</p>");
  j.execCommand("bold"); j.execCommand("formatBlock", false, "h2"); j.execCommand("justifyCenter");
  assert.deepEqual(runs, [["format.bold", undefined], ["block.heading", 2], ["block.align", "center"]]);
  assert.throws(() => j.execCommand("fontSize"), /Jodit command/);
  j.setReadOnly(true);
  assert.equal(j.element.attrs.has("readonly"), true);
});

test("events follow ours", () => {
  fakePage([]);
  const got: string[] = [];
  const j = compat.mount(new FakeEl() as never, { events: { change: () => got.push("change") } }, quiet) as any;
  j.element.fire("rte-change", { html: "" });
  assert.deepEqual(got, ["change"]);
});
