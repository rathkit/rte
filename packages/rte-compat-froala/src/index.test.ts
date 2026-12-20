import assert from "node:assert/strict";
import { test } from "node:test";
import { FakeEl, fakePage } from "../../rte-compat-core/src/fakes.test.ts";
import { compat } from "./index.ts";

const quiet = { onFinding: () => undefined };

test("options come to a plan", () => {
  const plan = compat.plan({ placeholderText: "Write", toolbarButtons: ["undo", "|", "bold", "fontSize", "insertLink"], charCounterMax: 50, heightMin: 200, htmlAllowedTags: ["p"], events: { contentChanged: () => undefined } }, quiet);
  assert.deepEqual([plan.placeholder, plan.maxlength, plan.layout], ["Write", 50, "undo | bold link"]);
  assert.equal(plan.findings.find((f) => f.name === "htmlAllowedTags")?.fit, "refused");
  assert.equal(plan.on.contentChanged?.length, 1);
  assert.equal(compat.plan({ toolbarButtons: { moreText: { buttons: ["bold", "italic"] }, moreRich: { buttons: ["insertLink"] } } }, quiet).layout, "bold italic | link");
});

test("nested methods reach the editor", () => {
  fakePage([]);
  const runs: unknown[][] = [];
  const f = compat.mount(new FakeEl() as never, {}, quiet) as any;
  f.element.editor = { commands: { run: (c: string, a: unknown) => { runs.push([c, a]); return true; }, state: () => undefined } };
  f.element.value = "<p>x</p>";
  assert.equal(f.html.get(), "<p>x</p>");
  f.html.set("<p>y</p>");
  assert.equal(f.element.value, "<p>y</p>");
  f.commands.bold(); f.paragraphFormat.apply("h2"); f.link.insert("https://e.test", "t", { target: "_blank" }); f.lists.format("UL");
  assert.deepEqual(runs, [["format.bold", undefined], ["block.heading", 2], ["link.set", { href: "https://e.test", newTab: true }], ["list.bulleted", undefined]]);
  assert.throws(() => f.format.toggle("mark"), /Froala format/);
});

test("events follow ours", () => {
  fakePage([]);
  const got: string[] = [];
  const f = compat.mount(new FakeEl() as never, { events: { contentChanged: () => got.push("changed"), focus: () => got.push("focus") } }, quiet) as any;
  f.element.fire("rte-change", { html: "" });
  f.element.fire("rte-focus", {});
  assert.deepEqual(got, ["changed", "focus"]);
});
