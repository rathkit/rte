import assert from "node:assert/strict";
import { test } from "node:test";
import { FakeEl, fakePage } from "../../rte-compat-core/src/fakes.test.ts";
import { compat } from "./index.ts";

const quiet = { onFinding: () => undefined };
const setup = () => {
  fakePage([]);
  const runs: unknown[][] = [];
  const v = compat.mount(new FakeEl() as never, {}, quiet) as any;
  v.element.editor = { commands: { run: (c: string, a: unknown) => { runs.push([c, a]); return true; }, state: () => undefined } };
  return { v, runs };
};

test("props come to a plan", () => {
  const doc = { content: { size: 7 }, textBetween: () => "one\ntwo" };
  const plan = compat.plan({ state: { doc }, editable: () => false, handleKeyDown: () => false, attributes: { class: "x" } }, quiet);
  assert.deepEqual([plan.html, plan.readOnly], ["<p>one</p><p>two</p>", true]);
  assert.equal(plan.findings.find((f) => f.name === "handleKeyDown")?.fit, "refused");
});

test("commands run only when given a dispatch function", () => {
  const { v, runs } = setup();
  const strong = { name: "strong" };
  assert.equal(v.toggleMark(strong)({}, undefined), true);
  assert.equal(runs.length, 0);
  v.toggleMark(strong)({}, () => undefined);
  v.setBlockType({ name: "heading" }, { level: 2 })({}, () => undefined);
  v.wrapInList({ name: "bullet_list" })({}, () => undefined);
  v.undo({}, () => undefined);
  assert.deepEqual(runs, [["format.bold", undefined], ["block.heading", 2], ["list.bulleted", undefined], ["history.undo", undefined]]);
  assert.throws(() => v.toggleMark({ name: "link" }), /ProseMirror mark/);
});

test("view members that have a counterpart", () => {
  const { v } = setup();
  v.element.hasAttribute = (n: string) => v.element.attrs.has(n);
  assert.equal(v.view.editable(), true);
  v.view.destroy();
});
