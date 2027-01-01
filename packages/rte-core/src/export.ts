// Document model in, deterministic HTML out. Empty blocks are written without padding. Attribute
// order is fixed. Marks nest in a fixed order so the same document always serializes the same way.
import { embedStyle, httpsAddress } from "./embed.ts";
import { escapeAttribute, escapeText } from "./html/entities.ts";
import { lineCss, SIDES } from "./cellborder.ts";
import { idsOf, isNotes } from "./notes.ts";
import { runsCode } from "./url.ts";
import { DEFAULT_MARKER, headerScope, type Block, type CellBorder, type Doc, type Inline, type List, type ListItem, type Mark, type Table, type TableCell } from "./model.ts";

const MARK_ORDER = ["link", "bold", "italic", "underline", "strike", "code", "sup", "sub", "highlight", "color", "background", "fontFamily", "fontSize", "class"] as const;
const TAGS = { bold: "strong", italic: "em", underline: "u", strike: "s", code: "code", sup: "sup", sub: "sub", highlight: "mark" } as const;

function openClose(mark: Mark): [string, string] {
  switch (mark.type) {
    case "link": {
      if (runsCode(mark.href)) return ["", ""];
      const rel = `${mark.newTab ? "noopener noreferrer " : ""}${mark.rel ?? ""}`.trim();
      return [`<a href="${escapeAttribute(mark.href)}"${mark.title ? ` title="${escapeAttribute(mark.title)}"` : ""}${mark.newTab ? ' target="_blank"' : ""}${rel ? ` rel="${escapeAttribute(rel)}"` : ""}>`, "</a>"];
    }
    case "color": return [`<span style="color: ${escapeAttribute(mark.value)};">`, "</span>"];
    case "background": return [`<span style="background-color: ${escapeAttribute(mark.value)};">`, "</span>"];
    case "fontFamily": return [`<span style="font-family: ${escapeAttribute(mark.value)};">`, "</span>"];
    case "fontSize": return [`<span style="font-size: ${escapeAttribute(mark.value)};">`, "</span>"];
    case "class": return [`<span class="${escapeAttribute(mark.value)}">`, "</span>"];
    default: return [`<${TAGS[mark.type]}>`, `</${TAGS[mark.type]}>`];
  }
}

/** Spaces that HTML would collapse are written as non-breaking spaces so they survive a round trip. */
function encodeSpaces(value: string, atStart: boolean, atEnd: boolean): string {
  let out = value.replace(/ {2,}/g, (run) => " ".repeat(run.length - 1) + " ");
  if (atStart && out.startsWith(" ")) out = ` ${out.slice(1)}`;
  if (atEnd && out.endsWith(" ")) out = `${out.slice(0, -1)} `;
  return out;
}

/** The style that places an image: floated to a side, or on a line of its own in the middle. */
const IMAGE_ALIGN_STYLE: Record<string, string> = {
  left: "float: left; margin: 0 1em 0.5em 0;",
  right: "float: right; margin: 0 0 0.5em 1em;",
  center: "display: block; margin: 0 auto;",
};

/**
 * An image as HTML. `placed` is whether it sits among other things (so its position is written on it); a caption that has no figure to
 * go in, because text is beside the picture, is kept in a `data-caption` attribute so that it is not lost and comes back when read.
 */
function exportImage(node: Extract<Inline, { type: "image" }>, placed: boolean): string {
  const style = `${placed && node.align ? IMAGE_ALIGN_STYLE[node.align] : ""}${imageOptions.fluidImages ? `${placed && node.align ? " " : ""}max-width: 100%; height: auto;` : ""}`;
  return `<img src="${escapeAttribute(node.src)}"${node.alt !== undefined ? ` alt="${escapeAttribute(node.alt)}"` : ""}`
    + `${node.width !== undefined ? ` width="${escapeAttribute(String(node.width))}"` : ""}${node.height !== undefined ? ` height="${escapeAttribute(String(node.height))}"` : ""}`
    + `${imageOptions.lazyImages ? ` loading="lazy" decoding="async"` : ""}`
    + `${style ? ` style="${style}"` : ""}${placed && node.caption ? ` data-caption="${escapeAttribute(node.caption)}"` : ""}>`;
}

/** How HTML is written, beyond the document itself. What a plugin asks for (the images plugin's `lazyImages` and `fluidImages`) is in the engine's `exportOptions`. */
export interface ExportOptions {
  /** Write `loading="lazy" decoding="async"` on images, so a page that shows the HTML loads them as they are scrolled to. */
  readonly lazyImages?: boolean;
  /** Write `max-width: 100%; height: auto;` on images, so they shrink to fit a narrow screen; their width and height attributes stay, so no space jumps. */
  readonly fluidImages?: boolean;
  /** A document that is one plain paragraph is written without its `<p>` (the modes plugin sets it). */
  readonly inline?: boolean;
}

/** The options of the document being written; the functions below read it, as they do the note numbers. */
let imageOptions: ExportOptions = {};

/** Where each reference's id first comes among the references, while a whole document is being written: that gives the reference its number. (A map, so a document with thousands of notes is not searched once per note.) */
let numbers: ReadonlyMap<string, number> = new Map();

/** Writes inline content as HTML. */
export function exportInline(content: readonly Inline[]): string {
  let out = "";
  content.forEach((node, i) => {
    if (node.type === "br") out += "<br>";
    else if (node.type === "note") out += `<sup data-note="${escapeAttribute(node.id)}"><a href="#fn-${escapeAttribute(node.id)}" id="fnref-${escapeAttribute(node.id)}" role="doc-noteref">${(numbers.get(node.id) ?? -1) + 1 || ""}</a></sup>`;
    else if (node.type === "image") out += exportImage(node, true);
    else {
      const sorted = [...node.marks].sort((a, b) => MARK_ORDER.indexOf(a.type) - MARK_ORDER.indexOf(b.type));
      const before = content[i - 1];
      // After a run that ends in a space, a leading space would collapse into it.
      let body = escapeText(encodeSpaces(node.text, !before || before.type === "br" || (before.type === "text" && before.text.endsWith(" ")), i === content.length - 1 || content[i + 1]?.type === "br"));
      for (let k = sorted.length - 1; k >= 0; k--) {
        const [open, close] = openClose(sorted[k] as Mark);
        body = open + body + close;
      }
      out += body;
    }
  });
  // A last <br> shows no line and reads back as padding, so a break the content ends with is written twice.
  return content.at(-1)?.type === "br" ? `${out}<br>` : out;
}

/** The style of a paragraph or heading: its alignment and how far it is indented (from the right for a right-to-left block). */
const blockStyle = (block: { readonly align?: string | undefined; readonly indent?: number | undefined; readonly dir?: string | undefined }): string => {
  const parts = [...(block.align ? [`text-align: ${block.align}`] : []), ...(block.indent ? [`margin-${block.dir === "rtl" ? "right" : "left"}: ${block.indent * 2}em`] : [])];
  return parts.length > 0 ? ` style="${escapeAttribute(parts.join("; "))};"` : "";
};
const dirAttr = (dir: string | undefined): string => (dir ? ` dir="${escapeAttribute(dir)}"` : "");
/** A block's named style (the presets plugin). */
const classAttr = (block: { readonly class?: string | undefined }): string => (block.class ? ` class="${escapeAttribute(block.class)}"` : "");
/** A paragraph's or heading's own attributes: its anchor and its direction. */
const blockAttrs = (block: { readonly id?: string; readonly dir?: string }): string => `${block.id ? ` id="${escapeAttribute(block.id)}"` : ""}${dirAttr(block.dir)}`;


function exportList(list: List, depth: number): string {
  const style = list.style !== undefined && list.style !== DEFAULT_MARKER(list.type, depth) ? ` style="list-style-type: ${escapeAttribute(list.style)};"` : "";
  const start = list.type === "ol" && list.start !== undefined && list.start !== 1 ? ` start="${escapeAttribute(String(list.start))}"` : "";
  // A bare item (no text, only a nested list) shows no marker, and neither does a task: it has its checkbox instead.
  const items = list.items.map((item): string => {
    const noMarker = item.checked !== undefined || (item.bare === true && item.content.length === 0 && (item.children[0]?.type === "ul" || item.children[0]?.type === "ol"));
    const box = item.checked === undefined ? "" : `<input type="checkbox" disabled${item.checked ? " checked" : ""}> `;
    // An item with paragraph breaks in it is written as paragraphs; the task's checkbox goes in the first.
    const paragraphs: Inline[][] = [[]];
    for (const node of item.content) {
      if (node.type === "br" && node.paragraph) paragraphs.push([]);
      else (paragraphs[paragraphs.length - 1] as Inline[]).push(node);
    }
    const text = paragraphs.length === 1 ? exportInline(item.content) : paragraphs.map((part, i) => `<p>${i === 0 ? box : ""}${exportInline(part)}</p>`).join("");
    const inner = `${paragraphs.length === 1 ? box : ""}${text}${item.children.map((child) => (child.type === "ul" || child.type === "ol" ? exportList(child, depth + 1) : exportBlock(child))).join("")}`;
    return list.notes ? inner : `<li${noMarker ? ' style="list-style-type: none;"' : ""}>${inner}</li>`;
  });
  // A note is an item with an address and a link back to its reference.
  if (list.notes) return `<section class="footnotes" role="doc-endnotes"><ol>${list.items.map((item, i) => `<li id="fn-${escapeAttribute(item.id ?? "")}" data-note="${escapeAttribute(item.id ?? "")}">${items[i]} <a href="#fnref-${escapeAttribute(item.id ?? "")}" role="doc-backlink">\u21A9\uFE0E</a></li>`).join("")}</ol></section>`;
  return `<${list.type}${classAttr(list)}${start}${style}>${items.join("")}</${list.type}>`;
}

/** The style of a cell: the color behind it and the lines round it. */
function cellStyle(cell: TableCell): string {
  const parts: string[] = [];
  if (cell.background) parts.push(`background-color: ${cell.background}`);
  if (cell.valign) parts.push(`vertical-align: ${cell.valign}`);
  if (cell.border !== undefined && !cell.borders) parts.push(`border: ${lineCss(cell.border)}`);
  else if (cell.borders) for (const side of SIDES) if (cell.borders[side] !== undefined) parts.push(`border-${side}: ${lineCss(cell.borders[side] as CellBorder | null)}`);
  return parts.length > 0 ? ` style="${escapeAttribute(parts.join("; "))};"` : "";
}

function exportCell(cell: TableCell, scope: "col" | "row"): string {
  const tag = cell.header ? "th" : "td";
  const attrs = `${cell.header ? ` scope="${scope}"` : ""}${cell.colspan > 1 ? ` colspan="${Number(cell.colspan)}"` : ""}${cell.rowspan > 1 ? ` rowspan="${Number(cell.rowspan)}"` : ""}${cellStyle(cell)}`;
  const only = cell.blocks.length === 1 ? cell.blocks[0] : undefined;
  const body = only?.type === "p" && !only.align && !only.dir && !only.indent && !only.class ? exportInline(only.content) : cell.blocks.map(exportBlock).join("");
  return `<${tag}${attrs}>${body}</${tag}>`;
}

function exportTable(table: Table): string {
  const rows = table.rows.map((row, r) => {
    const height = table.heights?.[r];
    return `<tr${height ? ` style="height: ${escapeAttribute(height)}"` : ""}>${row.map((cell) => exportCell(cell, headerScope(row))).join("")}</tr>`;
  });
  const cols = table.widths ? `<colgroup>${table.widths.map((w) => (w ? `<col style="width: ${escapeAttribute(w)}">` : "<col>")).join("")}</colgroup>` : "";
  // Where the table sits is said with margins, not a float, so text never wraps round it.
  const style = `${table.width ? `width: ${table.width}; ` : ""}${table.align ? `margin-left: auto; ${table.align === "center" ? "margin-right: auto; " : ""}` : ""}`;
  return `<table${classAttr(table)}${style ? ` style="${escapeAttribute(style.trim())}"` : ""}>${table.caption ? `<caption>${escapeText(table.caption)}</caption>` : ""}${cols}<tbody>${rows.join("")}</tbody></table>`;
}

/** Writes one block as HTML. */
export function exportBlock(block: Block): string {
  switch (block.type) {
    case "p": {
      // An image alone in its paragraph with a caption is a figure; its alignment is the paragraph's.
      const only = block.content.length === 1 ? block.content[0] : undefined;
      if (only?.type === "image" && only.caption) return `<figure${classAttr(block)}${blockAttrs(block)}${blockStyle(block)}>${exportImage(only, false)}<figcaption>${escapeText(only.caption)}</figcaption></figure>`;
      return `<p${classAttr(block)}${blockAttrs(block)}${blockStyle(block)}>${exportInline(block.content)}</p>`;
    }
    case "h": {
      const level = Number(block.level);
      return `<h${level}${classAttr(block)}${blockAttrs(block)}${blockStyle(block)}>${exportInline(block.content)}</h${level}>`;
    }
    case "ul": case "ol": return exportList(block, 0);
    case "dl": return `<dl>${block.entries.map((entry) => { const tag = entry.kind === "term" ? "dt" : "dd"; return `<${tag}>${exportInline(entry.content)}</${tag}>`; }).join("")}</dl>`;
    case "table": return exportTable(block);
    case "quote": {
      if (!block.details) return `<blockquote>${block.blocks.map(exportBlock).join("")}</blockquote>`;
      const [head, ...rest] = block.blocks;
      const summary = head?.type === "p" ? exportInline(head.content) : "";
      return `<details${block.details === "open" ? " open" : ""}><summary>${summary}</summary>${(head?.type === "p" ? rest : block.blocks).map(exportBlock).join("")}</details>`;
    }
    case "pre": {
      if (block.lang) return `<pre><code class="language-${escapeAttribute(block.lang)}">${escapeText(block.text)}</code></pre>`;
      // HTML drops a new line right after <pre>, so one the text starts with is written twice.
      return `<pre>${block.text.startsWith("\n") ? "\n" : ""}${escapeText(block.text)}</pre>`;
    }
    case "hr": return "<hr>";
    case "embed": {
      // Written from the checked fields only: a fixed set of attributes, and a sandbox always.
      const src = httpsAddress(block.src);
      return src ? `<figure class="rte-embed"><iframe src="${escapeAttribute(src)}" title="${escapeAttribute(block.title)}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-presentation" allow="" allowfullscreen style="${embedStyle(block.ratio)}"></iframe>${block.caption ? `<figcaption>${escapeText(block.caption)}</figcaption>` : ""}</figure>` : "";
    }
  }
}

/** What each block was last written as, for each setting of the two image options (four maps, made when first needed): a block is never changed once made, so an edit writes only the blocks it made. */
let written: WeakMap<Block, string>[] | undefined;

/** A block as HTML. One with no note reference in it (its text does not depend on the notes' numbers) and that is not the notes list is remembered. */
function exportCached(block: Block): string {
  const map = ((written ??= [])[(imageOptions.lazyImages ? 1 : 0) + (imageOptions.fluidImages ? 2 : 0)] ??= new WeakMap());
  const known = map.get(block);
  if (known !== undefined) return known;
  const html = exportBlock(block);
  if (!isNotes(block) && idsOf(block).length === 0) map.set(block, html);
  return html;
}

/** Writes a document as HTML, with the blocks separated by `separator` (default a newline). */
export function exportHtml(doc: Doc, separator = "", options: ExportOptions = {}): string {
  const outer = numbers;
  const outerOptions = imageOptions;
  const places = new Map<string, number>();
  let seen = 0;
  for (const block of doc.blocks) for (const id of idsOf(block)) { if (!places.has(id)) places.set(id, seen); seen++; }
  numbers = places;
  imageOptions = options;
  const [first] = doc.blocks;
  try { return options.inline && doc.blocks.length === 1 && first?.type === "p" ? exportInline(first.content) : doc.blocks.map(exportCached).join(separator); } finally { numbers = outer; imageOptions = outerOptions; }
}
