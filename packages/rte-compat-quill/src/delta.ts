// Quill keeps a document as a list of operations (a "delta"): text and embeds with attributes, where a line's own formatting sits on its
// closing newline. This turns one into HTML for our editor and back, for the formats both have. Anything else is dropped, and the table says so.
import { scanHtml } from "@rathkit/rte-compat-core";

/** One operation of a delta. */
export interface Op {
  insert: string | Record<string, unknown>;
  attributes?: Record<string, unknown>;
}
/** A delta as the other editor writes it. */
export interface DeltaLike {
  ops: Op[];
}

const esc = (text: string): string => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const safeHref = (href: unknown): string | undefined => (typeof href === "string" && /^(https?:|mailto:|tel:|\/|#)/i.test(href.trim()) ? href.trim() : undefined);

/** Wraps already-escaped text in the tags its inline attributes ask for. */
function inline(text: string, attrs: Record<string, unknown> = {}): string {
  let out = text;
  if (attrs.code) out = `<code>${out}</code>`;
  if (attrs.script === "sub") out = `<sub>${out}</sub>`;
  if (attrs.script === "super") out = `<sup>${out}</sup>`;
  if (attrs.strike) out = `<s>${out}</s>`;
  if (attrs.underline) out = `<u>${out}</u>`;
  if (attrs.italic) out = `<em>${out}</em>`;
  if (attrs.bold) out = `<strong>${out}</strong>`;
  const href = safeHref(attrs.link);
  if (href) out = `<a href="${esc(href)}">${out}</a>`;
  return out;
}

/** The HTML for a delta. Lists become one list for each run of items of one kind (indent is not kept); formats we have no counterpart for are left out. */
export function htmlFromDelta(delta: DeltaLike): string {
  const blocks: { html: string; attrs: Record<string, unknown> }[] = [];
  let line = "";
  const end = (attrs: Record<string, unknown> = {}): void => { blocks.push({ html: line, attrs }); line = ""; };
  for (const op of delta.ops) {
    if (typeof op.insert === "string") {
      const parts = op.insert.split("\n");
      parts.forEach((part, i) => {
        if (part) line += inline(esc(part), op.attributes);
        if (i < parts.length - 1) end(op.attributes);
      });
    } else if (typeof op.insert.image === "string") {
      const src = safeHref(op.insert.image) ?? (/^data:image\//i.test(op.insert.image) ? op.insert.image : undefined);
      if (src) line += `<img src="${esc(src)}" alt="${esc(String(op.attributes?.alt ?? ""))}">`;
    }
  }
  if (line) end();
  let out = "";
  let open: "ul" | "ol" | undefined;
  const close = (): void => { if (open) { out += `</${open}>`; open = undefined; } };
  let code = false;
  const closeCode = (): void => { if (code) { out += "</code></pre>"; code = false; } };
  for (const { html, attrs } of blocks) {
    const align = typeof attrs.align === "string" && ["center", "right", "justify"].includes(attrs.align) ? ` style="text-align: ${attrs.align}"` : "";
    if (attrs.list) {
      closeCode();
      const kind = attrs.list === "ordered" ? "ol" : "ul";
      if (open !== kind) { close(); out += `<${kind}>`; open = kind; }
      out += `<li>${html}</li>`;
      continue;
    }
    close();
    if (attrs["code-block"]) {
      out += code ? `\n${html}` : `<pre><code>${html}`;
      code = true;
      continue;
    }
    closeCode();
    const level = typeof attrs.header === "number" && attrs.header >= 1 && attrs.header <= 6 ? attrs.header : 0;
    if (level) out += `<h${level}${align}>${html}</h${level}>`;
    else if (attrs.blockquote) out += `<blockquote><p${align}>${html}</p></blockquote>`;
    else out += `<p${align}>${html || "<br>"}</p>`;
  }
  close();
  closeCode();
  return out;
}

const ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " " };
const unescape = (text: string): string => text.replace(/&(amp|lt|gt|quot|nbsp|#39);/g, (m) => ENTITIES[m] ?? m);

/**
 * A delta for the HTML our editor writes: paragraphs, headings, quotes, code blocks, lists, and the inline marks both have. What has no
 * counterpart (tables, colors, fonts, sizes, footnotes, embeds other than images) is not in the delta.
 */
export function deltaFromHtml(html: string): DeltaLike {
  const ops: Op[] = [];
  const push = (insert: string | Record<string, unknown>, attributes?: Record<string, unknown>): void => {
    const clean = attributes && Object.keys(attributes).length ? { ...attributes } : undefined;
    const last = ops[ops.length - 1];
    if (typeof insert === "string" && last && typeof last.insert === "string" && JSON.stringify(last.attributes ?? null) === JSON.stringify(clean ?? null) && !(clean && Object.keys(clean).some((k) => ["header", "list", "blockquote", "code-block", "align"].includes(k)))) last.insert += insert;
    else ops.push(clean ? { insert, attributes: clean } : { insert });
  };
  const marks: Record<string, unknown>[] = [];
  const current = (): Record<string, unknown> => Object.assign({}, ...marks);
  let block: Record<string, unknown> = {};
  const lists: ("bullet" | "ordered")[] = [];
  let quote = 0;
  let pre = false;
  let wrote = false;
  const lineEnd = (): void => { push("\n", block); wrote = false; };
  const inlineMark: Record<string, Record<string, unknown>> = { strong: { bold: true }, b: { bold: true }, em: { italic: true }, i: { italic: true }, u: { underline: true }, s: { strike: true }, del: { strike: true }, strike: { strike: true }, sup: { script: "super" }, sub: { script: "sub" }, code: { code: true } };
  const stack: { tag: string; mark: boolean }[] = [];
  for (const piece of scanHtml(html)) {
    const text = "text" in piece ? piece.text : undefined;
    const slash = "tag" in piece && piece.close ? "/" : "";
    const rawTag = "tag" in piece ? piece.tag : undefined;
    const attrText = "tag" in piece ? piece.attrs : "";
    if (text !== undefined) {
      if (pre) {
        const lines = unescape(text).split("\n");
        lines.forEach((l, i) => { if (l) { push(l); wrote = true; } if (i < lines.length - 1) { push("\n", { "code-block": true }); wrote = false; } });
      } else if (text.trim() !== "" || wrote) { push(unescape(text), current()); wrote = true; }
      continue;
    }
    const tag = rawTag!.toLowerCase();
    if (!slash) {
      if (tag === "br") { push("\n", block); continue; }
      if (tag === "img") {
        const src = /src="([^"]*)"/i.exec(attrText)?.[1];
        const alt = /alt="([^"]*)"/i.exec(attrText)?.[1];
        if (src) { push({ image: unescape(src) }, alt ? { alt: unescape(alt) } : undefined); wrote = true; }
        continue;
      }
      if (tag === "pre") { pre = true; continue; }
      if (pre && tag === "code") continue;
      stack.push({ tag, mark: tag in inlineMark || tag === "a" });
      if (tag in inlineMark) marks.push(inlineMark[tag]!);
      else if (tag === "a") { const href = /href="([^"]*)"/i.exec(attrText)?.[1]; marks.push(href ? { link: unescape(href) } : {}); }
      else if (/^h[1-6]$/.test(tag)) block = { header: Number(tag[1]) };
      else if (tag === "ul" || tag === "ol") lists.push(tag === "ul" ? "bullet" : "ordered");
      else if (tag === "li") block = { list: lists[lists.length - 1] ?? "bullet" };
      else if (tag === "blockquote") quote++;
      else if (tag === "p" || tag === "div") { block = quote ? { blockquote: true } : {}; const al = /text-align:\s*(center|right|justify)/i.exec(attrText)?.[1]; if (al) block = { ...block, align: al }; }
      continue;
    }
    if (tag === "pre") { pre = false; if (wrote) push("\n", { "code-block": true }); wrote = false; continue; }
    if (pre && tag === "code") continue;
    const entry = stack.pop();
    if (entry?.mark) marks.pop();
    if (/^h[1-6]$/.test(tag) || tag === "p" || tag === "li" || tag === "div") { lineEnd(); block = {}; }
    else if (tag === "ul" || tag === "ol") lists.pop();
    else if (tag === "blockquote") quote--;
  }
  return { ops };
}
