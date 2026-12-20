// A page that uses Editor.js can move to this editor in steps: `compat.mount(host, config)` builds our editor from the configuration the page gives the constructor (the host is the holder),
// and the instance answers the editor's `save`, `render`, `clear`, `focus`, `destroy`, `isReady` and the block, caret and read-only API calls that have a counterpart. The saved data and the
// data to render are the usual output (paragraphs, headings, lists, quotes, code, delimiters and images). Every option, method and callback the Editor.js documentation lists has a row, with
// what it comes to here.
import { classify, defineCompat, words, type EventEntry, type MethodEntry, type OptionEntry, type Surface } from "@rathkit/compat-core";
import { documented } from "./documented.ts";

type Block = { id?: string; type: string; data: Record<string, any> };
/** The output of a save: the blocks, with the time and a version. */
export type BlockData = { time?: number; blocks: Block[]; version?: string };

/** HTML for blocks of the usual types; the text of a block is HTML already (links, bold, italic), as the other editor writes it. Other types become nothing. */
export function htmlFromBlocks(blocks: readonly Block[]): string {
  return blocks.map((b) => {
    const d = b.data ?? {};
    switch (b.type) {
      case "paragraph": return `<p>${d.text ?? ""}</p>`;
      case "header": { const n = Math.min(6, Math.max(1, Number(d.level) || 2)); return `<h${n}>${d.text ?? ""}</h${n}>`; }
      case "list": { const tag = d.style === "ordered" ? "ol" : "ul"; return `<${tag}>${((d.items ?? []) as unknown[]).map((i) => `<li>${typeof i === "string" ? i : (i as { content?: string }).content ?? ""}</li>`).join("")}</${tag}>`; }
      case "quote": return `<blockquote>${d.text ?? ""}</blockquote>`;
      case "code": return `<pre><code>${esc(String(d.code ?? ""))}</code></pre>`;
      case "delimiter": return "<hr>";
      case "image": return `<img src="${attr(String(d.file?.url ?? d.url ?? ""))}" alt="${attr(String(d.caption ?? ""))}">`;
      default: return "";
    }
  }).join("");
}

/** Blocks for the editor's HTML: paragraphs, headings, lists (one level), quotes, code, rules and images; anything else is read as a paragraph of its text. */
export function blocksFromHtml(html: string): Block[] {
  const blocks: Block[] = [];
  const re = /<(p|h[1-6]|blockquote|pre|ul|ol)(?:\s[^>]*)?>([\s\S]*?)<\/\1>|<hr\s*\/?>|<img\s[^>]*>/gi;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    const tag = (m[1] ?? "").toLowerCase();
    if (!tag) {
      if (/^<hr/i.test(m[0])) blocks.push({ type: "delimiter", data: {} });
      else blocks.push({ type: "image", data: { file: { url: /src="([^"]*)"/.exec(m[0])?.[1] ?? "" }, caption: /alt="([^"]*)"/.exec(m[0])?.[1] ?? "" } });
    } else if (tag === "p") blocks.push({ type: "paragraph", data: { text: m[2] } });
    else if (tag[0] === "h") blocks.push({ type: "header", data: { text: m[2], level: Number(tag[1]) } });
    else if (tag === "blockquote") blocks.push({ type: "quote", data: { text: m[2], caption: "", alignment: "left" } });
    else if (tag === "pre") blocks.push({ type: "code", data: { code: (m[2] ?? "").replace(/<[^<>]*>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&") } });
    else blocks.push({ type: "list", data: { style: tag === "ol" ? "ordered" : "unordered", items: [...(m[2] ?? "").matchAll(/<li(?:\s[^>]*)?>([\s\S]*?)<\/li>/gi)].map((i) => (i[1] ?? "").replace(/<\/?(ul|ol)[^>]*>/gi, "")) } });
  }
  return blocks.map((b, i) => ({ id: `b${i}`, ...b }));
}

const esc = (text: string): string => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const attr = (text: string): string => esc(text).replace(/"/g, "&quot;");

const output = (s: Surface): BlockData => ({ time: Date.now(), blocks: blocksFromHtml(s.html()), version: "2.8.1" });


// The table is built inside one function, so a page that imports the package without using `compat` carries none of it.
function build() {
  const explicitOptions: OptionEntry[] = [
    ["data", "approximated", "The starting document from saved output: paragraphs, headings, lists, quotes, code, delimiters and images (other block types are left out).", (v, p) => { const blocks = (v as { blocks?: Block[] } | undefined)?.blocks; if (Array.isArray(blocks)) p.html = htmlFromBlocks(blocks); }],
    ["placeholder", "mapped", "The hint shown while the editor is empty.", (v, p) => { if (typeof v === "string") p.placeholder = v; }],
    ["autofocus", "mapped", "Focuses the editor once it is built.", (v, p) => { p.autofocus = Boolean(v); }],
    ["readOnly", "mapped", "Makes the editor read-only.", (v, p) => { p.readOnly = Boolean(v); }],
    ["onReady", "mapped", "Called once the editor is built and usable.", (v, p) => { if (typeof v === "function") (p.on.onReady ??= []).push(v as never); }],
    ["onChange", "approximated", "Called after each edit with an object that can save, and a change event of the type Changed (the block that changed is not named).", (v, p) => { if (typeof v === "function") (p.on.onChange ??= []).push(v as never); }],
  ];

  const options: OptionEntry[] = [
    ...explicitOptions,
    ...classify(words(documented.options), explicitOptions.map((r) => r[0]), [
      [/^(tools|tunes|inlineToolbar|defaultBlock)$/, "ignored", "The formats are built in: block types come from the editor's own features (headings, lists, quotes, code, rules, images) and the inline toolbar from the interface. A tool class is not loaded."],
      [/^(holder|holderId)$/, "ignored", "The host passed to the mount is the holder."],
      [/./, "ignored", "Accepted, with no effect here."],
    ]),
  ];

  const insert = (s: Surface, blocks: Block[]): void => { s.setHtml(s.html() + htmlFromBlocks(blocks)); };

  const explicitMethods: MethodEntry[] = [
    ["save", "approximated", "Output of the document: paragraphs, headings, one-level lists, quotes, code, delimiters and images, as a promise.", (s) => Promise.resolve(output(s))],
    ["saver.save", "approximated", "Same as save.", (s) => Promise.resolve(output(s))],
    ["isReady", "approximated", "A promise that resolves once the editor is built.", (s) => s.whenReady().then(() => undefined)],
    ["clear", "mapped", "Empties the document.", (s) => { s.setHtml(""); }],
    ["render", "approximated", "Replaces the document from saved output (see the data row for the block types).", (s, data: BlockData) => { s.setHtml(htmlFromBlocks(data.blocks)); return Promise.resolve(); }],
    ["focus", "mapped", "Focuses the editor.", (s) => { s.focus(); }],
    ["destroy", "mapped", "Takes the editor down and puts the host back.", (s) => { s.destroy(); }],
    ["blocks.clear", "mapped", "Empties the document.", (s) => { s.setHtml(""); }],
    ["blocks.render", "approximated", "Replaces the document from saved output.", (s, data: BlockData) => { s.setHtml(htmlFromBlocks(data.blocks)); return Promise.resolve(); }],
    ["blocks.getBlocksCount", "approximated", "The number of blocks, counted from the HTML.", (s) => blocksFromHtml(s.html()).length],
    ["blocks.insert", "approximated", "Adds a block of the usual types at the end (the position and focus arguments are not used).", (s, type: string, data: Record<string, unknown>) => { insert(s, [{ type: type ?? "paragraph", data: data ?? {} }]); }],
    ["caret.focus", "mapped", "Focuses the editor (the position is not used).", (s) => { s.focus(); return true; }],
    ["readOnly.toggle", "mapped", "Switches read-only mode; with an argument, sets it. Returns a promise of the new state.", (s, state?: boolean) => { const next = state ?? !s.element.hasAttribute("readonly"); s.setReadOnly(next); return Promise.resolve(next); }],
    ["i18n.t", "approximated", "Returns the key as given: the interface has its own texts.", (_s, key: string) => key],
  ];

  const methods: MethodEntry[] = [
    ...explicitMethods,
    ...classify(words(documented.methods), explicitMethods.map((r) => r[0]), [
      [/^(toolbar\.(open|close)|tooltip\.|selection\.(save|restore|setFakeBackground|removeFakeBackground))/, "ignored", "No counterpart: the interface shows and hides its own toolbars and tooltips, and keeps the selection itself."],
      [/^(blocks|caret|selection|sanitizer|listeners)\./, "refused", "Works on blocks by index or id, on the caret by block, or on Editor.js's own sanitizer. The document is HTML: use the selection and our commands, and the content policy for sanitizing."],
      [/./, "refused", "No counterpart."],
    ]),
  ];

  const events: EventEntry[] = [
    ["onReady", "mapped", "The editor is built and usable.", "ready", () => []],
    ["onChange", "approximated", "Sent after each edit: an object that can save, and a change event of the type Changed.", "change", (_d, s) => [{ saver: { save: () => Promise.resolve(output(s)) } }, { type: "Changed", detail: {} }]],
  ];

  return defineCompat({ product: "Editor.js", version: documented.version, source: "the configuration, API and base-concepts pages of the Editor.js documentation", options, methods, events, dotted: true });
}

/** Editor.js 2.8, as a compatibility package: `compat.mount(holder, config)`. */
export const compat = /* @__PURE__ */ build();
