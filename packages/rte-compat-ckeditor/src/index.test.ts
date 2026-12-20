import assert from "node:assert/strict";
import { test } from "node:test";
import { FakeEl, fakePage } from "../../rte-compat-core/src/fakes.test.ts";
import { compat } from "./index.ts";

const quiet = { onFinding: () => undefined };

test("config comes to a plan", () => {
  const plan = compat.plan({ initialData: "<p>hi</p>", placeholder: "Write", toolbar: { items: ["undo", "redo", "|", "bold", "heading", "|", "link", "mediaEmbed"] }, licenseKey: "x", plugins: [], collaboration: {} }, quiet);
  assert.deepEqual([plan.html, plan.placeholder], ["<p>hi</p>", "Write"]);
  assert.equal(plan.layout, "undo redo | bold block | link");
  assert.equal(plan.findings.find((f) => f.name === "collaboration")?.fit, "refused");
  assert.equal(plan.findings.find((f) => f.name === "plugins")?.fit, "ignored");
});

test("execute and the content methods", () => {
  fakePage([]);
  const runs: unknown[][] = [];
  const s = compat.mount(new FakeEl() as never, {}, quiet) as any;
  s.element.editor = { commands: { run: (c: string, a: unknown) => { runs.push([c, a]); return true; }, state: () => undefined } };
  s.execute("bold"); s.execute("heading", { value: "heading3" }); s.execute("link", "https://e.test"); s.execute("bulletedList");
  assert.deepEqual(runs, [["format.bold", undefined], ["block.heading", 3], ["link.set", { href: "https://e.test", newTab: false }], ["list.bulleted", undefined]]);
  assert.throws(() => s.execute("insertTable"), /CKEditor command/);
  s.setData("<p>x</p>");
  assert.equal(s.getData(), "<p>x</p>");
  s.enableReadOnlyMode("lock");
  assert.equal(s.element.attrs.has("readonly"), true);
});

test("the ready event follows ours", () => {
  fakePage([]);
  const s = compat.mount(new FakeEl() as never, {}, quiet) as any;
  let got = 0;
  s.on("ready", () => got++);
  s.element.fire("rte-ready", {});
  assert.equal(got, 1);
});
