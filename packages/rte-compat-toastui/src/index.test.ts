import assert from "node:assert/strict";
import { test } from "node:test";
import { FakeEl, fakePage } from "../../rte-compat-core/src/fakes.test.ts";
import { compat, htmlFromMarkdown, markdownFromHtml } from "./index.ts";

const quiet = { onFinding: () => undefined };

test("markdown becomes HTML and back", () => {
  const md = "# Title\n\nSome **bold** and *it* with [a link](https://e.test).\n\n* one\n* two\n\n> quote\n\n---\n\n```\nx < y\n```";
  const html = htmlFromMarkdown(md);
  assert.equal(html, '<h1>Title</h1><p>Some <strong>bold</strong> and <em>it</em> with <a href="https://e.test">a link</a>.</p><ul><li>one</li><li>two</li></ul><blockquote><p>quote</p></blockquote><hr><pre><code>x &lt; y</code></pre>');
  assert.equal(markdownFromHtml(html), md);
  assert.equal(htmlFromMarkdown("<script>"), "<p>&lt;script&gt;</p>");
});

test("options come to a plan", () => {
  const plan = compat.plan({ initialValue: "# Hi", placeholder: "Write", toolbarItems: [["heading", "bold"], ["ul", "codeblock"]], previewStyle: "vertical", plugins: [] }, quiet);
  assert.deepEqual([plan.html, plan.placeholder, plan.layout], ["<h1>Hi</h1>", "Write", "block bold | list-bulleted"]);
  assert.equal(plan.findings.find((f) => f.name === "plugins")?.fit, "refused");
  assert.equal(plan.findings.find((f) => f.name === "previewStyle")?.fit, "ignored");
});

test("methods and events", () => {
  fakePage([]);
  const runs: unknown[][] = [];
  const got: string[] = [];
  const t = compat.mount(new FakeEl() as never, { events: { change: () => got.push("change") } }, quiet) as any;
  t.element.editor = { commands: { run: (c: string, a: unknown) => { runs.push([c, a]); return true; }, state: () => undefined } };
  t.setMarkdown("## Two");
  assert.equal(t.getHTML(), "<h2>Two</h2>");
  assert.equal(t.getMarkdown(), "## Two");
  t.exec("bold"); t.exec("heading", { level: 3 }); t.exec("addLink", { linkUrl: "https://e.test" });
  assert.deepEqual(runs, [["format.bold", undefined], ["block.heading", 3], ["link.set", { href: "https://e.test", newTab: false }]]);
  assert.throws(() => t.exec("table"), /Toast UI command/);
  assert.equal(t.isWysiwygMode(), true);
  t.element.fire("rte-change", { html: "" });
  assert.deepEqual(got, ["change"]);
});
