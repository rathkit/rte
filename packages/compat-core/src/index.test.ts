import assert from "node:assert/strict";
import { test } from "node:test";
import { defineCompat, type Plan } from "./index.ts";
import { FakeEl, fakePage } from "./fakes.test.ts";

const compat = defineCompat({
  product: "Sample",
  version: "1.0",
  source: "tests",
  options: [
    ["html", "mapped", "the starting HTML", (v, p) => { p.html = String(v); }],
    ["readOnly", "mapped", "no edits", (v, p) => { p.readOnly = Boolean(v); }],
    ["theme", "ignored", "no effect here"],
    ["nested.depth", "approximated", "close", (v, p: Plan) => { p.maxlength = Number(v); }],
  ],
  methods: [
    ["getHtml", "mapped", "the HTML", (s) => s.html()],
    ["setHtml", "mapped", "replace", (s, h: string) => s.setHtml(h)],
    ["on", "mapped", "built in"],
    ["off", "mapped", "built in"],
    ["lock", "refused", "not supported"],
  ],
  events: [
    ["text-change", "mapped", "after an edit", "change", (html) => [html, "user"]],
    ["opened", "ignored", "never sent"],
  ],
  dotted: true,
});

test("a settings object comes to a plan, and says what each setting came to", () => {
  const plan = compat.plan({ html: "<p>x</p>", theme: "dark", nested: { depth: 5 }, mystery: 1 }, { onFinding: () => undefined });
  assert.equal(plan.html, "<p>x</p>");
  assert.equal(plan.maxlength, 5);
  assert.deepEqual(plan.findings.map((f) => [f.name, f.fit]), [["html", "mapped"], ["theme", "ignored"], ["nested.depth", "approximated"], ["mystery", "refused"]]);
});

test("a refused or unknown setting warns once, and throws in strict mode", () => {
  const seen: string[] = [];
  compat.plan({ mystery: 1, theme: "x" }, { onFinding: (f) => seen.push(f.name) });
  assert.deepEqual(seen, ["mystery", "theme"]);
  assert.throws(() => compat.plan({ mystery: 1 }, { strict: true }), /not a setting of Sample 1.0/);
  assert.doesNotThrow(() => compat.plan({ theme: "x" }, { strict: true, onFinding: () => undefined }));
});

test("the table is checked when it is defined: fits, notes, duplicates, and mapped rows that do nothing", () => {
  const base = { product: "P", version: "1", source: "s", methods: [], events: [] } as const;
  assert.throws(() => defineCompat({ ...base, options: [["a", "mapped", "x"]] }), /nothing does it/);
  assert.throws(() => defineCompat({ ...base, options: [["a", "ignored", " "]] }), /no note/);
  assert.throws(() => defineCompat({ ...base, options: [["a", "ignored", "x"], ["a", "ignored", "y"]] }), /listed twice/);
  assert.throws(() => defineCompat({ ...base, options: [["a", "nope" as never, "x"]] }), /not a fit/);
});

test("mounting builds the editor, wires the other editor's methods and events, and takes everything down on destroy", () => {
  fakePage(["rte-ui"]);
  const host = new FakeEl();
  const old = new FakeEl("p");
  host.appendChild(old);
  const instance = compat.mount(host as never, { html: "<p>hi</p>", readOnly: true }, { onFinding: () => undefined });
  const ui = host.childNodes[0]!;
  assert.equal(ui.tag, "rte-ui");
  const el = ui.childNodes[0]!;
  assert.deepEqual([el.attrs.get("value"), el.attrs.has("readonly"), el.attrs.get("label")], ["<p>hi</p>", true, "Sample"]);
  el.value = "<p>now</p>";
  assert.equal((instance as unknown as { getHtml(): string }).getHtml(), "<p>now</p>");
  (instance as unknown as { setHtml(h: string): void }).setHtml("<p>b</p>");
  assert.equal(el.value, "<p>b</p>");
  const got: unknown[][] = [];
  instance.on("text-change", (...a) => got.push(a));
  el.fire("rte-change", { html: "<p>c</p>" });
  assert.deepEqual(got, [[{ html: "<p>c</p>" }, "user"]]);
  instance.off("text-change");
  el.fire("rte-change", { html: "<p>d</p>" });
  assert.equal(got.length, 1);
  instance.surface.destroy();
  assert.equal(host.childNodes[0], old);
  assert.equal(host.childNodes.length, 1);
});

test("without the styled interface the plain toolbar goes above the editor, and a layout of false has none", () => {
  fakePage([]);
  const host = new FakeEl();
  compat.mount(host as never, { html: "x" }, { onFinding: () => undefined });
  assert.deepEqual(host.childNodes.map((n) => n.tag), ["rte-toolbar", "rte-editor"]);
  assert.equal(host.childNodes[0]!.attrs.get("for"), host.childNodes[1]!.id);
  const bare = new FakeEl();
  const none = defineCompat({ product: "P", version: "1", source: "s", options: [["toolbar", "mapped", "off", (v, p) => { if (v === false) p.layout = false; }]], methods: [], events: [] });
  none.mount(bare as never, { toolbar: false });
  assert.deepEqual(bare.childNodes.map((n) => n.tag), ["rte-editor"]);
});

test("a method with no effect here is reported, and strict mode refuses it", () => {
  fakePage([]);
  const instance = compat.mount(new FakeEl() as never, {}, { strict: true });
  assert.throws(() => instance.call("lock"), /not supported/);
  assert.throws(() => instance.call("nothing"), /not a method of Sample/);
});

test("a method named by a path of several parts sits on nested objects", () => {
  fakePage([]);
  const nested = defineCompat({ product: "Sample", version: "1.0", source: "tests", options: [], events: [], methods: [["a.b.c", "mapped", "deep", (s) => s.html()], ["a.d", "mapped", "shallow", () => 2]] });
  const instance = nested.mount(new FakeEl() as never, {}, { onFinding: () => undefined }) as any;
  assert.equal(instance.a.d(), 2);
  assert.equal(instance.a.b.c(), "");
});

test("the HTML scanner reads tags, text, nesting and attributes without patterns that backtrack", async () => {
  const { scanHtml, blocksOf, attrOf, textFromHtml } = await import("./index.ts");
  assert.deepEqual(scanHtml("a<b>c</b>1 < 2 <").map((p) => ("text" in p ? p.text : `${p.close ? "/" : ""}${p.tag}`)), ["a", "b", "c", "/b", "1 < 2 <"]);
  const blocks = blocksOf('<div><ul><li>a<ul><li>b</li></ul></li></ul><p class="x">t</p><hr><img src="u" alt="A"></div>', ["ul", "p", "hr", "img"]);
  assert.deepEqual(blocks.map((b) => [b.tag, b.inner]), [["ul", "<li>a<ul><li>b</li></ul></li>"], ["p", "t"], ["hr", ""], ["img", ""]]);
  assert.equal(attrOf(' src="u" alt="A b"', "alt"), "A b");
  assert.equal(attrOf(' data-src="u"', "src"), undefined);
  assert.equal(textFromHtml("<p>a &lt;b&gt;</p>"), "a <b>");
  assert.equal(blocksOf("<p>open", ["p"])[0]?.inner, "open");
  const long = "<".repeat(50000);
  assert.equal(scanHtml(long).length, 1);
});
