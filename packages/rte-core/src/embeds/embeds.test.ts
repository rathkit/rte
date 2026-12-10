import assert from "node:assert/strict";
import { test } from "node:test";
import { createEngine } from "../core.ts";
import { deleteBackward, deleteForward } from "../edit.ts";
import type { Engine } from "../engine.ts";
import { exportHtml } from "../export.ts";
import { importHtml } from "../import.ts";
import type { Block } from "../model.ts";
import { mode } from "../modes/plugin.ts";
import { caret } from "../path.ts";
import { embedsEngine } from "./plugin.ts";
import { approveEmbed, openStreetMap, vimeo, youtube, type EmbedProvider } from "./providers.ts";

const demo: EmbedProvider = { name: "Demo", hosts: ["player.example.test"] };
const make = (html: string, providers: readonly EmbedProvider[] = [demo]): Engine => {
  const e = createEngine({ platform: "other", onWarning: () => undefined });
  e.use(embedsEngine({ providers }));
  e.setDocument(importHtml(html, e.importOptions));
  return e;
};
const out = (e: Engine) => exportHtml(e.document);
const frame = (src: string, title = "Clip") => `<figure class="rte-embed"><iframe src="${src}" title="${title}"></iframe></figure>`;
const kinds = (e: Engine): string[] => e.document.blocks.map((b) => b.type);

test("closed by default: with no providers nothing is an embed, on any path", () => {
  const e = make(frame("https://player.example.test/v/1"), []);
  assert.deepEqual(kinds(e), ["p"]);
  assert.equal(e.commands.run("embed.insert", { url: "https://player.example.test/v/1", title: "Clip" }), false);
  e.setDocument({ blocks: [{ type: "embed", src: "https://player.example.test/v/1", title: "Clip" } as Block, { type: "p", content: [] }] });
  e.apply("touch", (doc, selection) => ({ doc: { blocks: [...doc.blocks] }, selection }));
  assert.deepEqual(kinds(e), ["p"], "a document that was set with an embed loses it at the next edit");
});

test("a provider covers its hosts and their subdomains, and nothing that only looks like them", () => {
  const ok = (url: string) => approveEmbed([demo], url)?.src;
  assert.equal(ok("https://player.example.test/v/1"), "https://player.example.test/v/1");
  assert.equal(ok("https://a.b.player.example.test/v/1"), "https://a.b.player.example.test/v/1");
  assert.equal(ok("HTTPS://PLAYER.Example.TEST/v/1"), "https://player.example.test/v/1");
  assert.equal(new URL(ok("https://player.example.test\\@evil.test/") as string).hostname, "player.example.test", "a backslash is a slash, as the browser reads it: the host is still ours");
  assert.equal(ok("https://player.example.test./v/1"), "https://player.example.test./v/1", "a trailing dot is the same host");
  for (const url of [
    "http://player.example.test/v/1", "https://player.example.test.evil.test/v/1", "https://evilplayer.example.test/v/1", "https://example.test/v/1",
    "https://player.example.test@evil.test/v/1", "https://user:pw@player.example.test/v/1", "https://player.example.test:8443/v/1",
    "https://evil.test/#https://player.example.test/", "https://evil.test/?u=player.example.test", "javascript:alert(1)", "data:text/html,x", "//player.example.test/v/1",
    "", "player.example.test/v/1",
  ]) assert.equal(ok(url), undefined, url);
});

test("a provider's rewriting is checked again: it cannot lead outside its own hosts or off https", () => {
  const sneaky: EmbedProvider = { name: "Sneaky", hosts: ["a.test"], fromUrl: (u) => u.searchParams.get("to") ?? undefined };
  assert.equal(approveEmbed([sneaky], "https://a.test/?to=https://evil.test/x"), undefined);
  assert.equal(approveEmbed([sneaky], "https://a.test/?to=http://a.test/x"), undefined);
  assert.equal(approveEmbed([sneaky], "https://a.test/?to=javascript:alert(1)"), undefined);
  assert.equal(approveEmbed([sneaky], "https://a.test/?to=https://b.a.test/x")?.src, "https://b.a.test/x");
});

test("the presets turn a page address into the player's, and refuse lookalikes and bad ids", () => {
  const to = (p: EmbedProvider, url: string) => approveEmbed([p], url)?.src;
  assert.equal(to(youtube, "https://www.youtube.com/watch?v=dQw4w9WgXcQ"), "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
  assert.equal(to(youtube, "https://youtu.be/dQw4w9WgXcQ?t=5"), "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
  assert.equal(to(youtube, "https://www.youtube.com/embed/dQw4w9WgXcQ"), "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
  assert.equal(to(youtube, "https://www.youtube.com/shorts/dQw4w9WgXcQ"), "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
  for (const url of ["https://www.youtube.com/watch?v=short", "https://www.youtube.com/watch?v=dQw4w9WgXcQ/../../x", "https://www.youtube.com/", "https://youtube.com.evil.test/watch?v=dQw4w9WgXcQ", "https://www.youtube.com/watch?v=" + "a".repeat(12)]) assert.equal(to(youtube, url), undefined, url);
  assert.equal(to(vimeo, "https://vimeo.com/123456"), "https://player.vimeo.com/video/123456");
  assert.equal(to(vimeo, "https://player.vimeo.com/video/123456?h=abc"), "https://player.vimeo.com/video/123456");
  assert.equal(to(vimeo, "https://vimeo.com/channels/x"), undefined);
  assert.equal(to(vimeo, "https://vimeo.com.evil.test/123456"), undefined);
  const map = "https://www.openstreetmap.org/export/embed.html?bbox=1%2C2%2C3%2C4&layer=mapnik";
  assert.equal(to(openStreetMap, map), map);
  assert.equal(to(openStreetMap, "https://www.openstreetmap.org/#map=5/1/2"), undefined);
});

test("embed.insert checks the address, needs a title, and puts the block between paragraphs with the caret after it", () => {
  const e = make("<p>one</p><p>two</p>");
  e.setSelection({ anchor: { path: [0], offset: 1 }, focus: { path: [0], offset: 1 } });
  assert.equal(e.commands.run("embed.insert", { url: "https://evil.test/v", title: "x" }), false);
  assert.equal(e.commands.run("embed.insert", { url: "https://player.example.test/v/1", title: "  " }), false);
  assert.equal(e.commands.run("embed.insert", { url: "https://player.example.test/v/1", title: " Clip ", ratio: "4:3", caption: "Why" }), true);
  assert.deepEqual(kinds(e), ["p", "embed", "p", "p"]);
  assert.deepEqual(e.document.blocks[1], { type: "embed", src: "https://player.example.test/v/1", title: "Clip", ratio: "4:3", caption: "Why" });
  assert.deepEqual(e.selection.focus, { path: [2], offset: 0 });
  assert.ok(e.undo());
  assert.deepEqual(kinds(e), ["p", "p"]);
});

test("an embed replaces an empty paragraph and goes after the top-level block when the caret is inside a quote", () => {
  const empty = make("<p>one</p><p></p>");
  empty.setSelection({ anchor: { path: [1], offset: 0 }, focus: { path: [1], offset: 0 } });
  empty.commands.run("embed.insert", { url: "https://player.example.test/v/1", title: "Clip" });
  assert.deepEqual(kinds(empty), ["p", "embed", "p"]);
  const quoted = make("<blockquote><p>in</p></blockquote><p>after</p>");
  quoted.setSelection({ anchor: { path: [0, 0], offset: 1 }, focus: { path: [0, 0], offset: 1 } });
  quoted.commands.run("embed.insert", { url: "https://player.example.test/v/1", title: "Clip" });
  assert.deepEqual(kinds(quoted), ["quote", "embed", "p", "p"]);
});

test("loading drops what is not approved, and lifts an approved embed out of anything it is inside, to just after it", () => {
  const quoted = make(`<blockquote><p>in</p>${frame("https://player.example.test/v/1")}${frame("https://evil.test/v/1")}</blockquote>${frame("https://player.example.test/v/2")}`);
  assert.deepEqual(kinds(quoted), ["quote", "embed", "embed"], "nothing is lost but the one that is not approved");
  assert.deepEqual(quoted.document.blocks.filter((b) => b.type === "embed").map((b) => (b as { src: string }).src), ["https://player.example.test/v/1", "https://player.example.test/v/2"]);
  const cell = make(`<table><tbody><tr><td>${frame("https://player.example.test/v/1")}</td></tr></tbody></table>`);
  assert.deepEqual(kinds(cell), ["table", "embed", "p"]);
  assert.ok(out(cell).includes("<iframe") && out(cell).indexOf("</table>") < out(cell).indexOf("<iframe"));
  const other = make(frame("https://evil.test/v/1"));
  assert.ok(!out(other).includes("<iframe"));
});

test("wrapping a range that holds an embed in a quote does not lose it", () => {
  const e = make(`<p>one</p>${frame("https://player.example.test/v/1")}<p>two</p>`);
  assert.deepEqual(kinds(e), ["p", "embed", "p"]);
  e.setSelection({ anchor: { path: [0], offset: 1 }, focus: { path: [2], offset: 1 } });
  assert.equal(e.commands.run("block.quote"), true);
  assert.ok(kinds(e).includes("embed"), `the embed is still there: ${kinds(e).join()}`);
  assert.equal(kinds(e)[0], "quote");
  assert.ok(e.undo());
  assert.deepEqual(kinds(e), ["p", "embed", "p"]);
});

test("a list of providers that changes later leaves no frame that is no longer approved", () => {
  const doc = { blocks: [{ type: "embed", src: "https://player.example.test/v/1", title: "Clip" } as Block, { type: "p", content: [] } as Block] };
  const e = createEngine({ doc, platform: "other", onWarning: () => undefined });
  e.use(embedsEngine({ providers: [{ name: "Other", hosts: ["other.example.test"] }] }));
  e.apply("touch", (d, selection) => ({ doc: { blocks: [...d.blocks] }, selection }));
  assert.deepEqual(kinds(e), ["p"]);
});

test("Backspace right after an embed removes it, as one undo step", () => {
  const e = make(frame("https://player.example.test/v/1") + "<p>after</p>");
  assert.deepEqual(kinds(e), ["embed", "p"]);
  e.setSelection({ anchor: { path: [1], offset: 0 }, focus: { path: [1], offset: 0 } });
  assert.equal(e.apply("delete", (d, s) => deleteBackward(d, s)), true);
  assert.deepEqual(kinds(e), ["p"]);
  e.setDocument(importHtml("<p>before</p>" + frame("https://player.example.test/v/1"), e.importOptions));
  e.setSelection({ anchor: { path: [0], offset: 6 }, focus: { path: [0], offset: 6 } });
  assert.equal(e.apply("delete", (d, s) => deleteForward(d, s)), true);
  assert.deepEqual(kinds(e), ["p"], "Delete at the end of the text before it removes it too");
  e.setDocument(importHtml(frame("https://player.example.test/v/1") + "<p>after</p>", e.importOptions));
  e.setSelection({ anchor: { path: [1], offset: 0 }, focus: { path: [1], offset: 0 } });
  e.apply("delete", (d, s) => deleteBackward(d, s));
  assert.ok(e.undo());
  assert.deepEqual(kinds(e), ["embed", "p"]);
});

const link = (text: string): Block => ({ type: "p", content: [{ type: "text", text, marks: [{ type: "link", href: text }] }] });
const transform = (e: Engine) => (e as unknown as { pasteTransforms: ((blocks: readonly Block[]) => readonly Block[])[] }).pasteTransforms[0] as (blocks: readonly Block[]) => readonly Block[];

test("a bare address pasted into an empty paragraph is a link first and an embed next: one Undo gives the link", async () => {
  const e = make("<p></p>");
  const address = "https://player.example.test/v/9";
  const pasted = transform(e)([link(address)]);
  e.apply("paste", () => ({ doc: { blocks: [...pasted] }, selection: caret({ path: [0], offset: address.length }) }));
  assert.deepEqual(kinds(e), ["p"]);
  await new Promise((done) => setTimeout(done, 5));
  assert.deepEqual(kinds(e), ["embed", "p"]);
  assert.equal((e.document.blocks[0] as { title: string }).title, "player.example.test");
  assert.ok(e.undo());
  assert.equal(out(e), `<p><a href="${address}">${address}</a></p>`);
  assert.ok(e.undo());
  assert.equal(out(e), "<p></p>");
});

test("an address is pasted as before when the paragraph is not empty, when it has more than an address, or when no provider covers it", async () => {
  const filled = make("<p>text</p>");
  filled.setSelection({ anchor: { path: [0], offset: 4 }, focus: { path: [0], offset: 4 } });
  const address = "https://player.example.test/v/9";
  filled.apply("paste", () => ({ doc: { blocks: [...transform(filled)([link(address)])] }, selection: caret({ path: [0], offset: 4 }) }));
  await new Promise((done) => setTimeout(done, 5));
  assert.deepEqual(kinds(filled), ["p"]);
  const empty = make("<p></p>");
  for (const blocks of [[link("https://evil.test/v/9")], [link(address), { type: "p", content: [] } as Block], [{ type: "p", content: [{ type: "text", text: `see ${address}`, marks: [] }] } as Block]]) {
    empty.apply("paste", () => ({ doc: { blocks: [...transform(empty)(blocks)] }, selection: caret({ path: [0], offset: 1 }) }));
    await new Promise((done) => setTimeout(done, 5));
    assert.ok(!kinds(empty).includes("embed"), JSON.stringify(blocks));
    empty.setDocument(importHtml("<p></p>", empty.importOptions));
  }
});

test("an editor kept to one paragraph(inline, single-line, plain text) leaves no embed in it", () => {
  const e = createEngine({ platform: "other", onWarning: () => undefined });
  e.use(embedsEngine({ providers: [demo] }));
  e.use(mode("plain"));
  e.setDocument(importHtml(`<p>text</p>${frame("https://player.example.test/v/1")}`, e.importOptions));
  e.apply("touch", (doc, selection) => ({ doc: { blocks: [...doc.blocks] }, selection }));
  assert.deepEqual(kinds(e), ["p"]);
  assert.equal(e.commands.run("embed.insert", { url: "https://player.example.test/v/1", title: "Clip" }), true, "the command still runs; the mode then repairs the document");
  assert.deepEqual(kinds(e), ["p"]);
});

test("the shape is one of three whatever the document holds: nothing a ratio says can leave its attribute", () => {
  const hostile = '1:1" onload="alert(1)';
  const html = exportHtml({ blocks: [{ type: "embed", src: "https://player.example.test/v/1", title: "Clip", ratio: hostile as never }] });
  assert.ok(!/onload/.test(html), html);
  assert.ok(html.includes("aspect-ratio: 16 / 9;"), html);
  assert.ok(!/onload|background|url\(/.test(html.replace(/title="[^"]*"/, "")), html);
  const e = make("<p>x</p>");
  e.setSelection({ anchor: { path: [0], offset: 1 }, focus: { path: [0], offset: 1 } });
  e.commands.run("embed.insert", { url: "https://player.example.test/v/1", title: "Clip", ratio: "1:1; background: url(https://evil.test/t)" });
  assert.equal((e.document.blocks[1] as { ratio?: string }).ratio, undefined, "an unknown shape is not stored");
});
