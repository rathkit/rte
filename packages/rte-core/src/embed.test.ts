import assert from "node:assert/strict";
import { test } from "node:test";
import { createEngine } from "./core.ts";
import { embedStyle, httpsAddress } from "./embed.ts";
import { embedsEngine } from "./embeds/plugin.ts";
import { exportHtml } from "./export.ts";
import { importBlocks, importHtml, type ImportOptions } from "./import.ts";
import { exportMarkdown } from "./markdown/export.ts";
import type { Doc, Embed } from "./model.ts";

// The embeds plugin with one provider sets the import option, as it does in an editor; the options a test gives instead are used as given.
const withProvider = (): ImportOptions => {
  const engine = createEngine({ platform: "other", onWarning: () => undefined });
  engine.use(embedsEngine({ providers: [{ name: "Demo", hosts: ["player.example.test"] }] }));
  return engine.importOptions;
};
const read = (html: string, options: ImportOptions = withProvider()): Doc => importHtml(html, options);
const embed: Embed = { type: "embed", src: "https://player.example.test/v/1", title: "A talk" };
const shape = '<figure class="rte-embed"><iframe src="https://player.example.test/v/1" title="A talk" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-presentation" allow="" allowfullscreen style="width: 100%; aspect-ratio: 16 / 9; border: 0;"></iframe></figure>';

test("an embed is written as exactly the fixed shape", () => {
  assert.equal(exportHtml({ blocks: [embed] }), shape);
  assert.equal(exportHtml({ blocks: [{ ...embed, ratio: "4:3", caption: "Why <b>it</b> matters" }] }), shape.replace("16 / 9", "4 / 3").replace("</iframe>", "</iframe><figcaption>Why &lt;b&gt;it&lt;/b&gt; matters</figcaption>"));
});

test("a title with quotes and markup cannot leave its attribute", () => {
  const html = exportHtml({ blocks: [{ ...embed, title: '"><script>x()</script>' }] });
  assert.ok(!html.includes("<script"), html);
  assert.ok(html.includes('title="&quot;&gt;&lt;script&gt;'), html);
});

test("an address that is not https, or has a user name or a port, is never written, whatever the document holds", () => {
  for (const src of ["http://player.example.test/v/1", "javascript:alert(1)", "data:text/html,x", "//player.example.test/v", "https://user:pw@player.example.test/v", "https://player.example.test:8443/v", "https://", "", "not an address"]) {
    assert.equal(exportHtml({ blocks: [{ ...embed, src }] }), "", src);
    assert.equal(httpsAddress(src), undefined, src);
  }
  assert.equal(httpsAddress("HTTPS://Player.Example.Test/v?x=1#t"), "https://player.example.test/v?x=1#t");
});

test("what is written is read back as the same embed, with its shape and caption", () => {
  for (const block of [embed, { ...embed, ratio: "1:1" as const }, { ...embed, ratio: "4:3" as const, caption: "Notes & more" }]) {
    assert.deepEqual(read(exportHtml({ blocks: [block] })).blocks.filter((b) => b.type === "embed"), [block]);
  }
});

test("without a list of providers every iframe is dropped, on every path", () => {
  assert.deepEqual(importBlocks(shape), []);
  assert.deepEqual(importBlocks('<iframe src="https://player.example.test/v/1"></iframe>'), []);
  assert.deepEqual(read(shape, { embedFrame: () => undefined }).blocks, [{ type: "p", content: [] }]);
});

test("a foreign frame from an approved provider is read, one from another host is not", () => {
  assert.deepEqual(read('<p>a</p><iframe width="560" height="315" src="https://player.example.test/v/2" title="Clip" allowfullscreen></iframe>').blocks.at(-1), { type: "embed", src: "https://player.example.test/v/2", title: "Clip" });
  assert.deepEqual(read('<iframe src="https://player.example.test/v/3"></iframe>').blocks[0], { type: "embed", src: "https://player.example.test/v/3", title: "player.example.test" });
  for (const src of ["https://evil.test/v", "http://player.example.test/v/1", "https://player.example.test.evil.test/v/1", "javascript:alert(1)", "data:text/html,<script>x</script>", ""]) {
    assert.ok(!read(`<iframe src="${src}"></iframe><figure class="rte-embed"><iframe src="${src}"></iframe></figure>`).blocks.some((b) => b.type === "embed"), src);
  }
});

test("the plugin's answer is checked again: an address that is not https never becomes an embed", () => {
  const answer = (src: string): ImportOptions => ({ embedFrame: () => ({ type: "embed", src, title: "T" }) });
  assert.ok(!read('<iframe src="x"></iframe>', answer("javascript:alert(1)")).blocks.some((b) => b.type === "embed"));
  assert.ok(!read('<iframe src="x"></iframe>', answer("https://user@player.example.test/")).blocks.some((b) => b.type === "embed"));
  assert.deepEqual(read('<iframe src="x"></iframe>', answer("HTTPS://Player.Example.Test/v")).blocks[0], { type: "embed", src: "https://player.example.test/v", title: "T" });
});

test("hostile frame markup becomes nothing but, at most, the fixed shape", () => {
  const hostile = [
    '<iframe src="https://player.example.test/v/1" srcdoc="<script>alert(1)</script>"></iframe>',
    '<iframe src="https://player.example.test/v/1" onload="alert(1)" sandbox="" style="position:fixed;inset:0;width:100vw;height:100vh"></iframe>',
    '<iframe src="https://player.example.test/v/1" title=\'" onload="alert(1)\'></iframe>',
    '<figure class="rte-embed"><iframe src="https://player.example.test/v/1"></iframe><script>alert(1)</script><figcaption><img src=x onerror=alert(1)>cap</figcaption></figure>',
    '<iframe src="https://player.example.test/v/1"><script>alert(1)</script></iframe>',
    '<object data="https://player.example.test/v/1"></object><embed src="https://player.example.test/v/1">',
  ];
  for (const html of hostile) {
    const out = exportHtml(read(html));
    assert.ok(!/<script|<object|<embed|<img/i.test(out), `${html} -> ${out}`);
    for (const frame of out.match(/<iframe[^>]*>/g) ?? []) {
      assert.ok(frame.includes('sandbox="allow-scripts allow-same-origin allow-presentation"'), frame);
      // Only the fixed attributes, with whatever a person wrote kept inside the quotes of the title.
      assert.deepEqual([...frame.replace(/"[^"]*"/g, "").matchAll(/[a-z-]+(?==|\s|>)/g)].map((m) => m[0]), ["iframe", "src", "title", "loading", "referrerpolicy", "sandbox", "allow", "allowfullscreen", "style"], frame);
    }
    assert.ok(!/srcdoc|position:|100vw/i.test(out), out);
  }
});

test("a style that is not exactly one of the three shapes gives the default shape", () => {
  const frame = (style: string): string => `<iframe src="https://player.example.test/v/1" style="${style}"></iframe>`;
  for (const style of ["aspect-ratio: 4 / 3", "width: 100%; aspect-ratio: 9 / 16; border: 0;", "width: 100%; aspect-ratio: 4 / 3; border: 0; position: fixed;"]) {
    assert.equal((read(frame(style)).blocks[0] as Embed).ratio, undefined, style);
  }
  assert.equal((read(frame(embedStyle("4:3"))).blocks[0] as Embed).ratio, "4:3");
});

test("a document of only an embed gets a paragraph to type in", () => {
  assert.deepEqual(read(shape).blocks.map((b) => b.type), ["embed", "p"]);
});

test("an embed is written in Markdown as its address on a line of its own", () => {
  assert.equal(exportMarkdown({ blocks: [{ type: "p", content: [{ type: "text", text: "before", marks: [] }] }, embed] }), "before\n\nhttps://player.example.test/v/1");
});

test("an embed written as Markdown holds only a checked address, never a line of markup", () => {
  const text = exportMarkdown({ blocks: [{ type: "p", content: [{ type: "text", text: "a", marks: [] }] }, { type: "embed", src: "https://player.example.test/x\n<script>alert(1)</script>", title: "t" }, { type: "embed", src: "javascript:alert(1)", title: "t" }] });
  assert.ok(!/<script|javascript/.test(text), text);
  assert.equal(text.split("\n").length, 3, "the address is one line, encoded as the browser encodes it: " + text);
  assert.ok(text.startsWith("a\n\nhttps://player.example.test/x%3Cscript%3E"), text);
});

test("the frame's attributes are the fixed ones, whatever the shape says, including a hostile value put straight in the document", () => {
  const html = exportHtml({ blocks: [{ ...embed, ratio: '4:3" onload="x' as never, caption: "c" }] });
  const frame = html.match(/<iframe[^>]*>/)?.[0] ?? "";
  assert.deepEqual([...frame.replace(/"[^"]*"/g, "").matchAll(/[a-z-]+(?==|\s|>)/g)].map((m) => m[0]), ["iframe", "src", "title", "loading", "referrerpolicy", "sandbox", "allow", "allowfullscreen", "style"], frame);
});
