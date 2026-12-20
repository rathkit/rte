import assert from "node:assert/strict";
import { test } from "node:test";
import { FakeEl, fakePage } from "../../rte-compat-core/src/fakes.test.ts";
import { compat } from "./index.ts";

const quiet = { onFinding: () => undefined };
const setup = (options: Record<string, unknown> = {}) => {
  fakePage([]);
  const runs: unknown[][] = [];
  const t = compat.mount(new FakeEl() as never, options, quiet) as any;
  t.element.editor = { commands: { run: (c: string, a: unknown) => { runs.push([c, a]); return true; }, state: () => ({ active: false }) }, focus: () => runs.push(["focus"]) };
  return { t, runs };
};

test("options come to a plan", () => {
  const plan = compat.plan({ content: "<p>hi</p>", editable: false, autofocus: "end", extensions: [], onUpdate: () => undefined, editorProps: {} }, quiet);
  assert.deepEqual([plan.html, plan.readOnly, plan.autofocus], ["<p>hi</p>", true, true]);
  assert.equal(plan.on.update?.length, 1);
  assert.equal(plan.findings.find((f) => f.name === "editorProps")?.fit, "refused");
  assert.throws(() => compat.plan({ content: { type: "doc" } }, quiet), /HTML string/);
});

test("commands and a chain run our commands", () => {
  const { t, runs } = setup();
  t.commands.toggleBold(); t.commands.setHeading({ level: 2 }); t.commands.setLink({ href: "https://e.test", target: "_blank" });
  t.chain().toggleItalic().undo().run();
  assert.deepEqual(runs, [["format.bold", undefined], ["block.heading", 2], ["link.set", { href: "https://e.test", newTab: true }], ["format.italic", undefined], ["history.undo", undefined]]);
  assert.equal(t.can().toggleBold(), true);
});

test("html, text, editable and events", () => {
  const { t } = setup({ content: "<p>a</p><p>b</p>" });
  t.element.value = "<p>a</p><p>b</p>";
  assert.equal(t.getHTML(), "<p>a</p><p>b</p>");
  assert.equal(t.getText(), "a\nb\n");
  t.element.hasAttribute = (n: string) => t.element.attrs.has(n);
  t.setEditable(false);
  assert.equal(t.isEditable(), false);
  const got: unknown[] = [];
  t.on("update", (e: { editor: unknown }) => got.push(e.editor === t.element));
  t.element.fire("rte-change", { html: "" });
  assert.deepEqual(got, [true]);
  assert.throws(() => t.isActive("table"), /Tiptap/);
});
