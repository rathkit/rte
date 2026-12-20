import assert from "node:assert/strict";
import { test } from "node:test";
import { FakeEl, fakePage } from "../../rte-compat-core/src/fakes.test.ts";
import { blocksFromHtml, compat, htmlFromBlocks } from "./index.ts";

const quiet = { onFinding: () => undefined };

test("blocks become HTML and back", () => {
  const blocks = [
    { type: "header", data: { text: "T", level: 2 } },
    { type: "paragraph", data: { text: "a <b>b</b>" } },
    { type: "list", data: { style: "ordered", items: ["x", "y"] } },
    { type: "code", data: { code: "a<b" } },
    { type: "delimiter", data: {} },
  ];
  const html = htmlFromBlocks(blocks);
  assert.equal(html, "<h2>T</h2><p>a <b>b</b></p><ol><li>x</li><li>y</li></ol><pre><code>a&lt;b</code></pre><hr>");
  assert.deepEqual(blocksFromHtml(html).map(({ id: _id, ...b }) => b), blocks);
});

test("config comes to a plan", () => {
  const plan = compat.plan({ holder: "e", data: { blocks: [{ type: "paragraph", data: { text: "hi" } }] }, placeholder: "Write", readOnly: true, tools: { header: {} }, logLevel: "ERROR" }, quiet);
  assert.deepEqual([plan.html, plan.placeholder, plan.readOnly], ["<p>hi</p>", "Write", true]);
  assert.equal(plan.findings.find((f) => f.name === "tools")?.fit, "ignored");
});

test("save, clear, render and onChange", async () => {
  fakePage([]);
  const got: unknown[] = [];
  const s = compat.mount(new FakeEl() as never, { onChange: (_api: unknown, ev: { type: string }) => got.push(ev.type) }, quiet) as any;
  s.element.value = "<p>one</p><hr>";
  assert.deepEqual((await s.save()).blocks.map((b: { type: string }) => b.type), ["paragraph", "delimiter"]);
  assert.equal(s.blocks.getBlocksCount(), 2);
  await s.render({ blocks: [{ type: "paragraph", data: { text: "new" } }] });
  assert.equal(s.element.value, "<p>new</p>");
  s.clear();
  assert.equal(s.element.value, "");
  s.element.fire("rte-change", { html: "" });
  assert.deepEqual(got, ["Changed"]);
});
