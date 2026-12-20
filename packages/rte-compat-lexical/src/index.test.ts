import assert from "node:assert/strict";
import { test } from "node:test";
import { FakeEl, fakePage } from "../../rte-compat-core/src/fakes.test.ts";
import { compat } from "./index.ts";

const quiet = { onFinding: () => undefined };

test("config comes to a plan", () => {
  const plan = compat.plan({ namespace: "x", editable: false, maxLength: 20, nodes: [], theme: {}, onError: () => undefined }, quiet);
  assert.deepEqual([plan.readOnly, plan.maxlength], [true, 20]);
  assert.equal(plan.findings.find((f) => f.name === "nodes")?.fit, "refused");
  assert.equal(plan.findings.find((f) => f.name === "theme")?.fit, "ignored");
});

test("dispatchCommand runs the common commands", () => {
  fakePage([]);
  const runs: unknown[][] = [];
  const s = compat.mount(new FakeEl() as never, {}, quiet) as any;
  s.element.editor = { commands: { run: (c: string, a: unknown) => { runs.push([c, a]); return true; }, state: () => undefined }, focus: () => undefined };
  assert.equal(s.dispatchCommand({ type: "FORMAT_TEXT_COMMAND" }, "bold"), true);
  assert.equal(s.dispatchCommand("INSERT_UNORDERED_LIST_COMMAND", undefined), true);
  assert.equal(s.dispatchCommand("TOGGLE_LINK_COMMAND", "https://e.test"), true);
  assert.equal(s.dispatchCommand("SOMETHING_ELSE", 1), false);
  assert.deepEqual(runs, [["format.bold", undefined], ["list.bulleted", undefined], ["link.set", { href: "https://e.test", newTab: false }]]);
  assert.throws(() => s.dispatchCommand("FORMAT_TEXT_COMMAND", "highlight"), /Lexical text format/);
});

test("listeners follow edits and can be stopped", () => {
  fakePage([]);
  const s = compat.mount(new FakeEl() as never, {}, quiet) as any;
  s.element.value = "<p>hi</p>";
  const texts: string[] = [];
  const stop = s.registerTextContentListener((t: string) => texts.push(t));
  s.element.fire("rte-change", { html: "" });
  stop();
  s.element.fire("rte-change", { html: "" });
  assert.deepEqual(texts, ["hi\n"]);
});
