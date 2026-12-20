import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { FakeEl, fakePage, type fakeSurface as FakeSurfaceFn } from "../../rte-compat-core/src/fakes.test.ts";
import { compat, deltaFromHtml, htmlFromDelta } from "./index.ts";

const documented = JSON.parse(readFileSync(new URL("./documented.json", import.meta.url), "utf8")) as { version: string; options: string[]; methods: string[]; events: string[] };
const names = (rows: readonly { name: string }[]) => rows.map((r) => r.name).sort();

test("the table has a row for every documented name, and no others", () => {
  assert.equal(compat.version, documented.version);
  assert.deepEqual(names(compat.coverage.options), [...documented.options].sort());
  assert.deepEqual(names(compat.coverage.methods), [...documented.methods].sort());
  assert.deepEqual(names(compat.coverage.events), [...documented.events].sort());
});

const quiet = { onFinding: () => undefined };

test("settings: placeholder, readOnly, formats, theme and the toolbar come to a plan", () => {
  const plan = compat.plan({ placeholder: "Write", readOnly: true, theme: "snow", modules: { toolbar: ["bold", { list: "ordered" }, [{ header: [1, 2, false] }], "link", "video"] } }, quiet);
  assert.equal(plan.placeholder, "Write");
  assert.equal(plan.readOnly, true);
  assert.equal(plan.layout, "bold list-numbered | block | link");
  assert.equal(compat.plan({ theme: "bubble" }, quiet).ui["selection-toolbar"], "");
  assert.equal(compat.plan({ theme: "bubble" }, quiet).layout, false);
  assert.equal(compat.plan({ theme: null }, quiet).layout, false);
  assert.equal(compat.plan({ formats: ["bold", "list", "header"] }, quiet).layout, "bold list-bulleted list-numbered list-check block");
  assert.equal(compat.plan({ formats: ["bold"], modules: { toolbar: ["italic"] } }, quiet).layout, "italic");
  assert.equal(compat.plan({ modules: { toolbar: false } }, quiet).layout, false);
});

test("settings that cannot be carried over are refused and named", () => {
  const seen: string[] = [];
  const plan = compat.plan({ registry: {}, modules: { keyboard: { bindings: {} }, clipboard: { matchers: [] }, history: { delay: 10 } }, scrollingContainer: "#x" }, { onFinding: (f) => seen.push(`${f.name}:${f.fit}`) });
  assert.deepEqual(seen.sort(), ["modules.clipboard.matchers:refused", "modules.history.delay:ignored", "modules.keyboard.bindings:refused", "modules:ignored", "registry:refused", "scrollingContainer:refused"].sort());
  assert.equal(plan.findings.length, 6);
  assert.throws(() => compat.plan({ registry: {} }, { strict: true }), /Quill: option "registry" is not supported/);
});

test("a delta becomes HTML and back for the formats both have", () => {
  const delta = { ops: [
    { insert: "Title" }, { insert: "\n", attributes: { header: 2 } },
    { insert: "plain " }, { insert: "bold", attributes: { bold: true } }, { insert: " and " }, { insert: "link", attributes: { link: "https://example.com/a?b=1&c=2" } }, { insert: "\n" },
    { insert: "one" }, { insert: "\n", attributes: { list: "bullet" } }, { insert: "two" }, { insert: "\n", attributes: { list: "bullet" } },
    { insert: "quoted" }, { insert: "\n", attributes: { blockquote: true } },
    { insert: "a < b" }, { insert: "\n", attributes: { "code-block": true } },
  ] };
  const html = htmlFromDelta(delta);
  assert.equal(html, '<h2>Title</h2><p>plain <strong>bold</strong> and <a href="https://example.com/a?b=1&amp;c=2">link</a></p><ul><li>one</li><li>two</li></ul><blockquote><p>quoted</p></blockquote><pre><code>a &lt; b</code></pre>');
  // A delta is normalized: neighbors with the same attributes are one operation, so the plain line break joins the text after it.
  const normalized = [...delta.ops.slice(0, 5), { insert: "link", attributes: { link: "https://example.com/a?b=1&c=2" } }, { insert: "\none" }, ...delta.ops.slice(8)];
  assert.deepEqual(deltaFromHtml(html).ops, normalized);
});

test("a delta cannot inject: scripts are text, unsafe links are dropped", () => {
  const html = htmlFromDelta({ ops: [{ insert: "<script>x</script>", attributes: { link: "javascript:alert(1)" } }, { insert: "\n" }] });
  assert.equal(html, "<p>&lt;script&gt;x&lt;/script&gt;</p>");
});

test("methods through an instance", () => {
  fakePage([]);
  const host = new FakeEl();
  const q = compat.mount(host as never, { placeholder: "x" }, quiet) as any;
  q.element.value = "<p>one</p><p>two</p>";
  assert.equal(q.getText(), "one\ntwo\n");
  assert.equal(q.getLength(), 8);
  assert.equal(q.getText(4, 3), "two");
  assert.equal(q.getSemanticHTML(), "<p>one</p><p>two</p>");
  assert.deepEqual((q.getContents() as { ops: unknown[] }).ops, [{ insert: "one\ntwo\n" }]);
  assert.throws(() => q.getContents(0, 3), /positions counted in characters/);
  q.setText("a\nb & c");
  assert.equal(q.element.value, "<p>a</p><p>b &amp; c</p>");
  q.setContents({ ops: [{ insert: "x", attributes: { italic: true } }, { insert: "\n" }] });
  assert.equal(q.element.value, "<p><em>x</em></p>");
  assert.equal(q.getModule("history"), q.history);
  assert.equal(q.getModule("nothing"), undefined);
});

test("format maps to our commands, and an unknown format throws", () => {
  fakePage([]);
  const q = compat.mount(new FakeEl() as never, {}, quiet) as unknown as { format(n: string, v: unknown): void; surface: ReturnType<typeof FakeSurfaceFn> };
  const runs: unknown[][] = [];
  const el = (q as unknown as { element: { editor?: unknown } }).element;
  el.editor = { commands: { run: (c: string, a: unknown) => { runs.push([c, a]); return true; }, state: () => ({ enabled: true, active: false, value: undefined }) } };
  q.format("bold", true);
  q.format("header", 2);
  q.format("list", "ordered");
  q.format("link", "https://example.com");
  q.format("align", "center");
  q.format("indent", "-1");
  assert.deepEqual(runs, [["format.bold", undefined], ["block.heading", 2], ["list.numbered", undefined], ["link.set", { href: "https://example.com" }], ["block.align", "center"], ["block.outdent", undefined]]);
  assert.throws(() => q.format("font", "serif"), /no counterpart/);
});

test("refused methods throw with what to use instead, and ignored ones do nothing", () => {
  fakePage([]);
  const q = compat.mount(new FakeEl() as never, {}, { strict: true }) as any;
  assert.throws(() => q.deleteText(0, 1), /not supported/);
  assert.throws(() => q.getSelection(), /not supported/);
  assert.equal(q.update(), undefined);
  assert.throws(() => q.setSelection(3, 2), /positions counted in characters/);
});

test("events: text-change carries the new and the previous document; selection-change follows focus and blur", () => {
  fakePage([]);
  const q = compat.mount(new FakeEl() as never, { }, quiet) as any;
  const changes: unknown[][] = [];
  const selections: unknown[][] = [];
  const all: unknown[][] = [];
  q.on("text-change", (...a: unknown[]) => changes.push(a));
  q.on("selection-change", (...a: unknown[]) => selections.push(a));
  q.on("editor-change", (...a: unknown[]) => all.push(a));
  q.element.fire("rte-change", { html: "<p>a</p>" });
  q.element.fire("rte-change", { html: "<p>ab</p>" });
  q.element.fire("rte-focus", {});
  q.element.fire("rte-blur", {});
  assert.deepEqual((changes[1]![0] as { ops: unknown[] }).ops, [{ insert: "ab\n" }]);
  assert.deepEqual((changes[1]![1] as { ops: unknown[] }).ops, [{ insert: "a\n" }]);
  assert.equal(changes[1]![2], "user");
  assert.deepEqual(selections, [[{ index: 0, length: 0 }, null, "user"], [null, { index: 0, length: 0 }, "user"]]);
  assert.deepEqual(all.map((a) => a[0]), ["text-change", "text-change", "selection-change", "selection-change"]);
});
