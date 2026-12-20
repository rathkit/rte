import assert from "node:assert/strict";
import { test } from "node:test";
import { FakeEl, fakePage } from "../../rte-compat-core/src/fakes.test.ts";
import { compat } from "./index.ts";

const quiet = { onFinding: () => undefined };
const setup = (init: Record<string, unknown> = {}) => {
  fakePage([]);
  const runs: unknown[][] = [];
  const t = compat.mount(new FakeEl() as never, init, quiet) as any;
  t.element.editor = { commands: { run: (c: string, a: unknown) => { runs.push([c, a]); return true; }, state: (c: string) => ({ active: c === "format.bold" }) } };
  return { t, runs };
};

test("init options come to a plan", () => {
  const plan = compat.plan({ placeholder: "Write", readonly: true, toolbar: "undo redo | bold italic | alignleft link", menubar: false, setup: () => undefined, plugins: "lists" }, quiet);
  assert.deepEqual([plan.placeholder, plan.readOnly], ["Write", true]);
  assert.equal(plan.layout, "undo redo | bold italic | link");
  assert.equal(plan.findings.find((f) => f.name === "setup")?.fit, "refused");
  assert.equal(plan.findings.find((f) => f.name === "plugins")?.fit, "ignored");
});

test("execCommand and the query methods", () => {
  const { t, runs } = setup();
  assert.equal(t.execCommand("Bold"), true);
  assert.equal(t.execCommand("FormatBlock", false, "h2"), true);
  assert.equal(t.execCommand("CreateLink", false, "https://e.test"), true);
  assert.equal(t.execCommand("mceNoSuchThing"), false);
  assert.deepEqual(runs, [["format.bold", undefined], ["block.heading", 2], ["link.set", { href: "https://e.test", newTab: false }]]);
  assert.equal(t.queryCommandState("Bold"), true);
  assert.equal(t.queryCommandState("Italic"), false);
  assert.equal(t.queryCommandSupported("Undo"), true);
  assert.throws(() => t.execCommand("FormatBlock", false, "pre"), /TinyMCE block format/);
});

test("content methods and events", () => {
  const { t } = setup();
  t.element.value = "<p>a</p>";
  assert.equal(t.getContent(), "<p>a</p>");
  assert.equal(t.getContent({ format: "text" }), "a\n");
  t.setContent("<p>b</p>");
  assert.equal(t.element.value, "<p>b</p>");
  const got: string[] = [];
  t.on("Change", () => got.push("change"));
  t.on("focus", () => got.push("focus"));
  t.element.fire("rte-change", { html: "" });
  t.element.fire("rte-focus", {});
  assert.deepEqual(got, ["change", "focus"]);
});
