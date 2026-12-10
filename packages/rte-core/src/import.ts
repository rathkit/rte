// HTML and plain text in, document model out. This is the one pipeline for load, set-content, paste and drop:
// it parses without a DOM, applies the allow-lists, then builds the model, so nothing unsafe is ever created.
import { httpsAddress } from "./embed.ts";
import { decodeEntities } from "./html/entities.ts";
import { parseHtml, type HElement, type HNode } from "./html/parse.ts";
import { CONTENT_PROFILES, DATA_IMAGE_SIGNATURES, DEFAULT_LINK_SCHEMES, DROPPED_ELEMENTS, GROUPING_ELEMENTS, IMAGE_SCHEMES } from "./policy.ts";
import { parseLine, SIDES, withSides, type Line, type Side } from "./cellborder.ts";
import {
  ANCHOR_ID, COLOR_VALUE, COLUMN_WIDTH, LINK_REL, MAX_INDENT, NOTE_ID, ROW_HEIGHT, inlineText, normalizeInline, type Align, type ImageAlign, type CellBorder, type Direction, type Block, type Doc, type Embed, type Inline, type ItemChild, type List, type ListItem, type Mark, type MarkType, type Paragraph,
  type TableCell,
} from "./model.ts";
import { asChildren, fixup } from "./path.ts";
import { DEFAULT_MARKER } from "./model.ts";

/** Handed to a recognizer so it can read content without knowing how the importer works inside. */
export interface ImportContext {
  /** Converts nodes to inline content the way the importer would, joining separate paragraphs with line breaks. */
  inline(nodes: readonly HNode[]): Inline[];
}

/** One list item that a recognizer found written as something else (a paragraph with a marker, say). The importer nests items by level. */
export interface RecognizedListItem {
  readonly listItem: {
    readonly type: "ul" | "ol";
    readonly style?: string;
    readonly start?: number;
    /** 1 for the outermost list. */
    readonly level: number;
    /** Items with the same level and list id belong to one list. */
    readonly listId: string;
    readonly content: readonly Inline[];
  };
}

/**
 * Teaches the importer about markup from a particular source. It sees every element before the importer does and returns data
 * (never importer internals); the importer builds the document from it. EXPERIMENTAL, like the plugin API it is part of.
 */
export interface ImportRecognizer {
  /** Return what the element stands for to take it over, or undefined to let the importer handle it. */
  element?(el: HElement, context: ImportContext): readonly RecognizedListItem[] | undefined;
  /** The marker kind and style of a list item that carries vendor markup describing it. */
  listItemStyle?(li: HElement): { readonly type: "ul" | "ol"; readonly style?: string } | undefined;
}

export interface ImportOptions {
  /**
   * Cleans an SVG data address and returns a safe one, or undefined to refuse it. Without this, SVG images are refused:
   * SVG can run script and load files, so it is never passed through as it came.
   */
  readonly sanitizeSvg?: ((dataUrl: string) => string | undefined) | undefined;
  /** Recognizers for markup from particular sources, tried in order. */
  readonly recognizers?: readonly ImportRecognizer[];
  /**
   * Which `iframe` addresses become embeds (the embeds plugin sets it): asked with the address as the markup gave it, it answers the
   * address of the player to keep, or undefined to drop the frame. Without it every `iframe` is dropped.
   */
  readonly embedSrc?: ((src: string) => string | undefined) | undefined;
  /**
   * Which class names a block, or a span of text, keeps (the presets plugin sets it): asked with the tag (`p`, `h1` to `h6`, `ul`, `ol`, `table`, `span`)
   * and each name in its `class`, in order; the first it accepts is kept. Without it no class is kept.
   */
  readonly blockClass?: ((tag: string, name: string) => boolean) | undefined;
  /**
   * The font family or size a span keeps (the fonts plugin sets it): asked with `family` or `size` and the value as the markup gave it, it
   * answers the value from the host's list to keep (for a size, the nearest), or undefined to drop it. Without it no font is kept.
   */
  readonly fontValue?: ((property: "family" | "size", raw: string) => string | undefined) | undefined;
  /**
   * `semantic` keeps only meaning (bold, italic, underline, strike, super/subscript, list markers, spans).
   * `allowlist` also keeps text color, background color and alignment. Paste uses `semantic`.
   */
  readonly styles?: "semantic" | "allowlist";
  /** URL schemes a link may use besides relative and fragment addresses. */
  readonly linkSchemes?: readonly string[];
  /**
   * Give a link whose address starts with a host name (`www.example.com/a`, `example.com`) an `https://` scheme, instead of keeping
   * it as a relative address that would point into the page's own site. Default false; pasting turns it on.
   */
  readonly addLinkScheme?: boolean;
  /** Keep empty paragraphs. Content that is loaded keeps them; pasted content does not. */
  readonly keepEmptyBlocks?: boolean;
  /** Keep the anchors of paragraphs and headings (`id`, and `<a id>` or `<a name>` in them). Default true; pasting turns it off, since another page's ids mean nothing here. */
  readonly keepIds?: boolean;
  /** Largest `data:` image address, in characters. 0 refuses every `data:` image. Default 12 million. */
  readonly maxDataImageLength?: number;
  /** Longest markup read, in characters. Longer markup is refused whole: nothing is read, `onLimit` is told. Default 50 million. */
  readonly maxInputLength?: number;
  /** Keep an image whose address is relative (`a.png`, `/a.png`). Default true; pasting turns it off (see `pasteRelativeImages`). */
  readonly relativeImages?: boolean;
  /** Keep relative image addresses when pasting. Default false: a pasted `/path` would be fetched from the page's own origin. */
  readonly pasteRelativeImages?: boolean;
  /** Deepest element nesting read; deeper elements are left out and their content kept. Default 100. */
  readonly maxDepth?: number;
  /** Told when reading failed for a reason in the reader or a recognizer: the content is then left out and nothing is thrown. */
  readonly onError?: (error: unknown) => void;
  /** Told when markup was refused for being longer than `maxInputLength`. */
  readonly onLimit?: (info: { readonly limit: "maxInputLength"; readonly max: number; readonly length: number }) => void;
}

interface Settings {
  readonly allowStyles: boolean;
  readonly schemes: ReadonlySet<string>;
  readonly addLinkScheme: boolean;
  readonly keepEmpty: boolean;
  readonly ids: boolean;
  readonly maxData: number;
  readonly relative: boolean;
  readonly svg: ((dataUrl: string) => string | undefined) | undefined;
  readonly recognizers: readonly ImportRecognizer[];
  readonly cls: ImportOptions["blockClass"];
  readonly font: ImportOptions["fontValue"];
  readonly embed: ImportOptions["embedSrc"];
}

const DROP = DROPPED_ELEMENTS;
const CONTAINERS = GROUPING_ELEMENTS;
const MARK_TAGS: Record<string, "bold" | "italic" | "underline" | "strike" | "code" | "sup" | "sub" | "highlight"> = {
  strong: "bold", b: "bold", em: "italic", i: "italic", cite: "italic", dfn: "italic", var: "italic", u: "underline", ins: "underline",
  s: "strike", strike: "strike", del: "strike", code: "code", tt: "code", kbd: "code", samp: "code", sup: "sup", sub: "sub", mark: "highlight",
};
const COLOR = COLOR_VALUE;

export function parseStyle(style: string | undefined): Map<string, string> {
  const out = new Map<string, string>();
  if (!style) return out;
  let depth = 0;
  let quote = "";
  let start = 0;
  const flush = (end: number): void => {
    const part = style.slice(start, end);
    const colon = part.indexOf(":");
    if (colon > 0) out.set(part.slice(0, colon).trim().toLowerCase(), part.slice(colon + 1).trim().replace(/\s*!important$/i, ""));
  };
  for (let i = 0; i < style.length; i++) {
    const ch = style[i] as string;
    if (quote) {
      if (ch === quote) quote = "";
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "(") depth++;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    else if (ch === ";" && depth === 0) {
      flush(i);
      start = i + 1;
    }
  }
  flush(style.length);
  return out;
}

const INVISIBLE = /[\u0000-\u0020\u007f-\u009f\u200b-\u200f\u2028\u2029\ufeff]/g;

/** Returns the address when its scheme is allowed, otherwise undefined. Obfuscation with spaces, tabs or entities does not help. */
export function safeUrl(raw: string | undefined, schemes: ReadonlySet<string>): string | undefined {
  if (raw === undefined) return undefined;
  // Browsers ignore control characters and spaces anywhere inside the scheme, so the check ignores them too.
  // The check is of the address as it is returned: trimmed, which also takes Unicode spaces off.
  const value = raw.trim();
  const probe = value.replace(INVISIBLE, "");
  // A backslash means a local or network path, which would leak the copier's folder names.
  if (probe === "" || probe.includes("\\")) return undefined;
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(probe);
  if (scheme && !schemes.has((scheme[1] as string).toLowerCase())) return undefined;
  return value;
}

// A host name at the start of an address, with an optional port, followed by a path, query, fragment or nothing.
const HOST_START = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+([a-z]{2,63})(?::\d{1,5})?(?:[/?#]|$)/i;
// Names that end like a file (`page.html`, `notes.pdf`) are more likely a relative file than a site.
const FILE_ENDING = /^(?:html?|php|aspx?|jsp|pdf|docx?|xlsx?|pptx?|txt|md|csv|png|jpe?g|gif|svg|webp)$/i;

/** `www.example.com/a` becomes `https://www.example.com/a`; any other address is returned as it was. */
function withHostScheme(raw: string | undefined): string | undefined {
  const value = raw?.trim() ?? "";
  const host = HOST_START.exec(value);
  return host && !FILE_ENDING.test(host[1] as string) ? `https://${value}` : raw;
}

/** Returns the image address when it is a remote address or a real raster image, otherwise undefined. */
function safeImageSrc(raw: string | undefined, settings: Pick<Settings, "maxData" | "svg" | "relative">): string | undefined {
  if (raw === undefined) return undefined;
  const value = raw.trim();
  if (/^data:/i.test(value)) {
    if (value.length > settings.maxData) return undefined;
    // SVG is not trusted as it arrives; it is rewritten from a parsed, allow-listed copy.
    if (/^data:image\/svg\+xml/i.test(value)) return settings.svg?.(value);
    const match = /^data:(image\/[a-z]+);base64,([A-Za-z0-9+/]{8,})/i.exec(value);
    if (!match) return undefined;
    const body = match[2] as string;
    // Trust the bytes, not the declared type: the start of the data must match a raster format.
    return DATA_IMAGE_SIGNATURES.some(([, magic]) => body.startsWith(magic)) ? value : undefined;
  }
  // An address with no scheme and not starting with // is relative: the page's own origin, which a pasted address must not reach.
  if (!settings.relative && !/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(value.replace(INVISIBLE, ""))) return undefined;
  return safeUrl(value, new Set(IMAGE_SCHEMES));
}

interface Ctx {
  readonly marks: readonly Mark[];
  readonly inLink: boolean;
  readonly pre: boolean;
}

interface Li {
  content: Inline[];
  /** Lists still being built, and the finished blocks an item may hold. */
  children: (L | ItemChild)[];
  level?: number;
  listId?: string;
  checked?: boolean;
  id?: string;
  bare?: true;
}
interface L {
  type: "ul" | "ol";
  notes?: true;
  start?: number;
  style?: string;
  items: Li[];
  class?: string;
}

/** The class a block keeps: the first name in its `class` that the host's list allows for its tag. */
const classOf = (el: HElement, settings: Settings, tag = el.tag): { class?: string } => {
  const name = settings.cls && (el.attrs.class ?? "").split(/\s+/).find((n) => n && settings.cls?.(tag, n));
  return name ? { class: name } : {};
};
type Out = Block | L;

class Sink {
  blocks: Out[] = [];
  run: Inline[] = [];
  /** An anchor met in the text, waiting for the paragraph or heading it belongs to. */
  anchor: string | undefined;
  readonly settings: Settings;
  constructor(settings: Settings) {
    this.settings = settings;
  }

  text(value: string, marks: readonly Mark[], pre: boolean): void {
    if (value === "") return;
    if (pre) {
      this.push({ type: "text", text: value.replace(/\r\n?/g, "\n"), marks });
      return;
    }
    let collapsed = value.replace(/[ \t\n\r\f]+/g, " ");
    const last = this.run[this.run.length - 1];
    const atStart = last === undefined || last.type === "br" || (last.type === "text" && last.text.endsWith(" "));
    if (atStart && collapsed.startsWith(" ")) collapsed = collapsed.slice(1);
    this.push({ type: "text", text: collapsed, marks });
  }

  push(node: Inline): void {
    if (node.type === "text" && node.text === "") return;
    this.run.push(node);
  }

  /** Turns the pending inline run into a block. A trailing line break is a placeholder and is dropped. */
  flush(make: (content: Inline[]) => Block = (content) => ({ type: "p", content }), explicit = false): void {
    let content = normalizeInline(this.run);
    this.run = [];
    const last = content[content.length - 1];
    if (last?.type === "text" && last.text.endsWith(" ")) {
      const trimmed = last.text.replace(/ +$/, "");
      content = [...content.slice(0, -1), ...(trimmed ? [{ ...last, text: trimmed }] : [])];
    }
    if (content[content.length - 1]?.type === "br") content = content.slice(0, -1);
    // Pasted content: a trailing run of spaces that are non-breaking (a word processor's end-of-paragraph marker) is junk.
    if (!this.settings.keepEmpty) {
      const end = content[content.length - 1];
      if (end?.type === "text" && /[\u00a0 ]$/.test(end.text)) {
        const trimmed = end.text.replace(/[\u00a0 ]+$/, "");
        content = [...content.slice(0, -1), ...(trimmed ? [{ ...end, text: trimmed }] : [])];
      }
    }
    // Only a paragraph or heading the author actually wrote may be empty. Boundaries between containers never add one.
    if (content.length === 0 && !(explicit && this.settings.keepEmpty)) return;
    const block = make(content);
    const id = this.anchor;
    this.anchor = undefined;
    this.blocks.push(id && (block.type === "p" || block.type === "h") && !block.id ? { ...block, id } : block);
  }
}

/** Headings are bold by themselves, so a bold mark inside one carries no meaning. */
const withoutBold = (content: Inline[]): Inline[] =>
  normalizeInline(content.map((node): Inline => (node.type === "text" ? { ...node, marks: node.marks.filter((m) => m.type !== "bold") } : node)));

const levelOf = (value: string | undefined): number | undefined => {
  const n = value === undefined ? NaN : Number.parseInt(value, 10);
  return Number.isFinite(n) && n >= 1 && n <= 12 ? n : undefined;
};

const anchorOf = (raw: string | undefined, settings: Settings): string | undefined => (settings.ids && raw !== undefined && ANCHOR_ID.test(raw) ? raw : undefined);

const ALIGNS = new Set(["left", "center", "right", "justify"]);
function alignOf(el: HElement, settings: Settings): Align | undefined {
  if (!settings.allowStyles) return undefined;
  const value = (parseStyle(el.attrs.style).get("text-align") ?? el.attrs.align ?? "").toLowerCase();
  return ALIGNS.has(value) && value !== "left" ? (value as Align) : undefined;
}

/** How an image sits: floated to a side, on a line of its own in the middle, or (the old `align` attribute) to a side. */
function imageAlignOf(el: HElement, settings: Settings): ImageAlign | undefined {
  const style = settings.allowStyles ? parseStyle(el.attrs.style) : new Map<string, string>();
  const float = (style.get("float") ?? "").toLowerCase();
  if (float === "left" || float === "right") return float;
  const margin = (style.get("margin") ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  const centered = (style.get("margin-left")?.toLowerCase() === "auto" && style.get("margin-right")?.toLowerCase() === "auto")
    || (margin.length === 1 && margin[0] === "auto") || ((margin.length === 2 || margin.length === 3) && margin[1] === "auto") || (margin.length === 4 && margin[1] === "auto" && margin[3] === "auto");
  if ((style.get("display") ?? "").toLowerCase() === "block" && centered) return "center";
  const attr = (el.attrs.align ?? "").toLowerCase();
  return attr === "left" || attr === "right" ? attr : undefined;
}

/** A length in pixels, for the units word processors write indents in. NaN for anything else. */
function lengthToPx(value: string): number {
  const m = /^(-?\d*\.?\d+)(px|pt|in|cm|mm|em|rem|pc)?$/.exec(value.trim().toLowerCase());
  if (!m) return Number.NaN;
  const n = Number(m[1]);
  switch (m[2]) {
    case "pt": return (n * 96) / 72;
    case "in": return n * 96;
    case "cm": return (n * 96) / 2.54;
    case "mm": return (n * 96) / 25.4;
    case "pc": return n * 16;
    case "em": case "rem": return n * 16;
    default: return n;
  }
}

/** How far in a block is moved from its start edge, in steps of 2em (32px): from `margin-left`, or `margin-right` for a right-to-left block. */
function indentOf(el: HElement, settings: Settings): number | undefined {
  if (!settings.allowStyles) return undefined;
  const style = parseStyle(el.attrs.style);
  const value = style.get(dirOf(el) === "rtl" ? "margin-right" : "margin-left") ?? style.get("padding-left");
  if (!value) return undefined;
  const steps = Math.round(lengthToPx(value) / 32);
  return Number.isFinite(steps) && steps >= 1 ? Math.min(steps, MAX_INDENT) : undefined;
}

/** The reading direction an element declares with its `dir` attribute. (`auto` and anything else mean "not said".) */
function dirOf(el: HElement): Direction | undefined {
  const value = (el.attrs.dir ?? "").toLowerCase();
  return value === "ltr" || value === "rtl" ? value : undefined;
}

interface MarkChange {
  readonly add: Mark[];
  /** Mark types the element explicitly turns off, such as `font-weight: normal` on a bold wrapper. */
  readonly remove: MarkType[];
}

function styleMarks(el: HElement, ctx: Ctx, settings: Settings): MarkChange {
  const add: Mark[] = [];
  const remove: MarkType[] = [];
  const tag = el.tag;
  const style = parseStyle(el.attrs.style);
  const mark = MARK_TAGS[tag];

  // An explicit style beats the tag: <b style="font-weight: normal"> is not bold.
  const weight = style.get("font-weight");
  const bold = weight === undefined ? undefined : weight === "bold" || weight === "bolder" || Number(weight) >= 600;
  if (bold === true || (bold === undefined && mark === "bold")) add.push({ type: "bold" });
  else if (bold === false) remove.push("bold");

  const fontStyle = style.get("font-style");
  const italic = fontStyle === undefined ? undefined : fontStyle.startsWith("italic") || fontStyle.startsWith("oblique");
  if (italic === true || (italic === undefined && mark === "italic")) add.push({ type: "italic" });
  else if (italic === false) remove.push("italic");

  const decoration = style.get("text-decoration") ?? style.get("text-decoration-line");
  const underline = decoration === undefined ? undefined : /underline/.test(decoration) && tag !== "a" && !ctx.inLink;
  if (underline === true || (underline === undefined && mark === "underline")) add.push({ type: "underline" });
  else if (decoration !== undefined && !/underline/.test(decoration)) remove.push("underline");
  const strike = decoration === undefined ? undefined : /line-through/.test(decoration);
  if (strike === true || (strike === undefined && mark === "strike")) add.push({ type: "strike" });
  else if (strike === false) remove.push("strike");

  if (mark === "code" || mark === "sup" || mark === "sub" || mark === "highlight") add.push({ type: mark });
  const align = style.get("vertical-align");
  if (align === "super") add.push({ type: "sup" });
  else if (align === "sub") add.push({ type: "sub" });
  // A named inline style: a class the host's list allows on a span, in every profile.
  const named = tag === "span" && classOf(el, settings).class;
  if (named) add.push({ type: "class", value: named });
  // A font from the host's list, in every profile and when pasting: the list decides, never the markup.
  if (settings.font) {
    const family = style.get("font-family");
    const size = style.get("font-size");
    const keptFamily = family ? settings.font("family", family) : undefined;
    const keptSize = size ? settings.font("size", size) : undefined;
    if (keptFamily) add.push({ type: "fontFamily", value: keptFamily });
    if (keptSize) add.push({ type: "fontSize", value: keptSize });
  }
  if (settings.allowStyles) {
    const color = tag === "font" ? el.attrs.color : style.get("color");
    if (color && COLOR.test(color.trim())) add.push({ type: "color", value: color.trim().toLowerCase() });
    const background = style.get("background-color");
    if (background && COLOR.test(background.trim())) add.push({ type: "background", value: background.trim().toLowerCase() });
  }
  return { add, remove };
}

const ROW_PARTS = new Set(["tbody", "thead", "tfoot", "tr"]);
const isBlank = (node: HNode): boolean => node.type === "text" && node.text.trim() === "";

function convertNodes(nodes: readonly HNode[], sink: Sink, ctx: Ctx, settings: Settings): void {
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i] as HNode;
    if (node.type === "text") {
      sink.text(node.text, ctx.marks, ctx.pre);
      continue;
    }
    if (ROW_PARTS.has(node.tag)) {
      // Rows without their table, as some clipboards deliver them: neighbouring rows are read as one table.
      const rows: HNode[] = [node];
      while (i + 1 < nodes.length && (isBlank(nodes[i + 1] as HNode) || ROW_PARTS.has((nodes[i + 1] as HElement).tag))) {
        i++;
        if (!isBlank(nodes[i] as HNode)) rows.push(nodes[i] as HNode);
      }
      sink.flush();
      sink.blocks.push(convertTable({ type: "el", tag: "table", attrs: {}, children: rows }, ctx, settings));
      continue;
    }
    convertElement(node, sink, ctx, settings);
  }
}

function withMarks(ctx: Ctx, change: MarkChange, extra?: Partial<Ctx>): Ctx {
  if (change.add.length === 0 && change.remove.length === 0 && !extra) return ctx;
  // One mark of each type at most. A link, color or background replaces an outer one; the others just add.
  const merged = ctx.marks.filter((m) => !change.remove.includes(m.type) || change.add.some((a) => a.type === m.type));
  for (const mark of change.add) {
    const at = merged.findIndex((m) => m.type === mark.type);
    if (at === -1) merged.push(mark);
    else if (mark.type === "link" || mark.type === "color" || mark.type === "background" || mark.type === "fontFamily" || mark.type === "fontSize") merged[at] = mark;
  }
  return { ...ctx, ...extra, marks: merged };
}


/** Inline content of some nodes, with separate paragraphs joined by line breaks. */
function inlineOf(nodes: readonly HNode[], ctx: Ctx, settings: Settings): Inline[] {
  const inner = new Sink({ ...settings, keepEmpty: false });
  convertNodes(nodes, inner, ctx, settings);
  inner.flush();
  const content: Inline[] = [];
  for (const block of inner.blocks) if (block.type === "p" || block.type === "h") content.push(...(content.length > 0 ? [{ type: "br" } as Inline] : []), ...block.content);
  return normalizeInline(content);
}

// Footnotes, in the shapes found in the wild: ours (`sup data-note`), and `role="doc-noteref"`, `data-footnote-ref` and `footnote-ref`
// for references, `doc-endnotes`, `data-footnotes` and `footnotes` for the list, and `doc-backlink` and the like for the way back.
const NOTE_PREFIX = /^(?:user-content-)?(?:fnref|fn)[-:_]?/i;
const noteId = (raw: string | undefined, strip: boolean): string | undefined => {
  const id = strip ? raw?.replace(/^#/, "").replace(NOTE_PREFIX, "").replace(/[^\w-]/g, "") : raw;
  return id !== undefined && NOTE_ID.test(id) ? id : undefined;
};
const hasClass = (el: HElement, name: string): boolean => (el.attrs.class ?? "").split(/\s+/).includes(name);

/** The frame as an embed, if the plugin approves its address. The title is the frame's own, else the name of its host. */
function embedOf(el: HElement, settings: Settings): Embed | undefined {
  const src = httpsAddress(settings.embed?.(el.attrs.src ?? ""));
  if (!src) return undefined;
  const ratio = /^width: 100%; aspect-ratio: (16 \/ 9|4 \/ 3|1 \/ 1); border: 0;$/.exec((el.attrs.style ?? "").trim())?.[1]?.replace(" / ", ":") as Embed["ratio"];
  return { type: "embed", src, title: (el.attrs.title ?? "").trim().slice(0, 200) || new URL(src).hostname, ...(ratio && ratio !== "16:9" ? { ratio } : {}) };
}

function convertElement(el: HElement, sink: Sink, ctx: Ctx, settings: Settings): void {
  const tag = el.tag;
  if (tag === "iframe") {
    const embed = embedOf(el, settings);
    if (embed) { sink.flush(); sink.blocks.push(embed); }
    return;
  }
  if (DROP.has(tag) || tag === "title") return;
  if (el.attrs.hidden !== undefined || /display\s*:\s*none/i.test(el.attrs.style ?? "")) return;

  for (const recognizer of settings.recognizers) {
    const found = recognizer.element?.(el, { inline: (nodes) => inlineOf(nodes, ctx, settings) });
    if (!found) continue;
    sink.flush();
    for (const { listItem } of found) {
      sink.blocks.push({
        type: listItem.type,
        ...(listItem.start !== undefined && listItem.start !== 1 ? { start: listItem.start } : {}),
        ...(listItem.style !== undefined ? { style: listItem.style } : {}),
        items: [{ content: normalizeInline(listItem.content as Inline[]), children: [], level: listItem.level, listId: listItem.listId }],
      });
    }
    return;
  }
  const headingLevel = el.attrs.role === "heading" ? levelOf(el.attrs["aria-level"]) : undefined;
  if (headingLevel !== undefined && headingLevel <= 6 && (tag === "p" || tag === "div" || tag === "span")) {
    // A paragraph that declares itself a heading (word processors on the web do) is a heading.
    sink.flush();
    convertNodes(el.children, sink, ctx, settings);
    const level = headingLevel as 1 | 2 | 3 | 4 | 5 | 6;
    sink.flush((content) => ({ type: "h", level, content: withoutBold(content) }), true);
    return;
  }

  if (tag === "a" && (el.attrs.role === "doc-backlink" || el.attrs["data-footnote-backref"] !== undefined || hasClass(el, "footnote-back") || hasClass(el, "footnote-backref"))) return;
  if ((tag === "sup" && el.attrs["data-note"] !== undefined) || (tag === "a" && (el.attrs.role === "doc-noteref" || el.attrs["data-footnote-ref"] !== undefined || hasClass(el, "footnote-ref")))) {
    const id = tag === "sup" ? noteId(el.attrs["data-note"], false) : noteId(el.attrs.href, true);
    if (id !== undefined) {
      sink.push({ type: "note", id });
      return;
    }
  }
  if (el.attrs.role === "doc-endnotes" || el.attrs["data-footnotes"] !== undefined || hasClass(el, "footnotes")) {
    sink.flush();
    for (const ol of el.tag === "ol" ? [el] : el.children) if (ol.type === "el" && ol.tag === "ol") sink.blocks.push(convertList(ol, ctx, settings, true));
    return;
  }

  switch (tag) {
    case "br":
      sink.push({ type: "br" });
      return;
    case "hr":
      sink.flush();
      sink.blocks.push({ type: "hr" });
      return;
    case "img": {
      const src = safeImageSrc(el.attrs.src, settings);
      if (!src) return;
      const size = (value: string | undefined): number | undefined => {
        const n = value === undefined ? NaN : Number.parseInt(value, 10);
        return Number.isFinite(n) && n > 0 && n < 100000 ? n : undefined;
      };
      const width = size(el.attrs.width);
      const height = size(el.attrs.height);
      const align = imageAlignOf(el, settings);
      const caption = (el.attrs["data-caption"] ?? "").trim();
      sink.push({
        type: "image", src, ...(el.attrs.alt !== undefined ? { alt: el.attrs.alt } : {}),
        ...(width !== undefined ? { width } : {}), ...(height !== undefined ? { height } : {}), ...(align ? { align } : {}),
        ...(caption !== "" ? { caption: caption.slice(0, 1000) } : {}),
      });
      return;
    }
    case "figure": {
      const frame = settings.embed ? el.children.find((n): n is HElement => n.type === "el" && n.tag === "iframe") : undefined;
      const embed = frame && embedOf(frame, settings);
      if (embed) {
        const note = el.children.find((n): n is HElement => n.type === "el" && n.tag === "figcaption");
        const caption = note ? inlineText(inlineOf(note.children, ctx, settings)).trim().slice(0, 1000) : "";
        sink.flush();
        sink.blocks.push(caption ? { ...embed, caption } : embed);
        return;
      }
      // A figure with one picture and a caption is a paragraph holding the picture with its caption.
      const pictures: HElement[] = [];
      const captions: HElement[] = [];
      const visit = (nodes: readonly HNode[]): void => {
        for (const n of nodes) {
          if (n.type !== "el") continue;
          if (n.tag === "img") pictures.push(n);
          else if (n.tag === "figcaption") captions.push(n);
          else visit(n.children);
        }
      };
      visit(el.children);
      const caption = captions[0] && inlineText(inlineOf(captions[0].children, ctx, settings)).trim();
      if (pictures.length !== 1 || !caption || captions.length !== 1) break;
      const holder = new Sink({ ...settings, keepEmpty: false });
      convertElement(pictures[0] as HElement, holder, ctx, settings);
      holder.flush();
      const first = holder.blocks[0];
      const image = first?.type === "p" ? first.content[0] : undefined;
      if (image?.type !== "image" || first?.type !== "p" || first.content.length !== 1) break;
      sink.flush();
      const align = alignOf(el, settings);
      const dir = dirOf(el);
      sink.blocks.push({ type: "p", content: [{ ...image, caption }], ...classOf(el, settings, "p"), ...(align ? { align } : {}), ...(dir ? { dir } : {}) });
      return;
    }
    case "p": {
      sink.flush();
      convertNodes(el.children, sink, ctx, settings);
      const align = alignOf(el, settings);
      const dir = dirOf(el);
      const indent = indentOf(el, settings);
      const cls = classOf(el, settings);
      const id = anchorOf(el.attrs.id, settings);
      sink.flush((content) => ({ type: "p", content, ...cls, ...(id ? { id } : {}), ...(align ? { align } : {}), ...(dir ? { dir } : {}), ...(indent ? { indent } : {}) }), true);
      return;
    }
    case "h1": case "h2": case "h3": case "h4": case "h5": case "h6": {
      sink.flush();
      convertNodes(el.children, sink, ctx, settings);
      const level = Number(tag[1]) as 1 | 2 | 3 | 4 | 5 | 6;
      const align = alignOf(el, settings);
      const dir = dirOf(el);
      const indent = indentOf(el, settings);
      const cls = classOf(el, settings);
      const id = anchorOf(el.attrs.id, settings);
      sink.flush((content) => ({ type: "h", level, content: withoutBold(content), ...cls, ...(id ? { id } : {}), ...(align ? { align } : {}), ...(dir ? { dir } : {}), ...(indent ? { indent } : {}) }), true);
      return;
    }
    case "ul": case "ol":
      sink.flush();
      sink.blocks.push(convertList(el, ctx, settings));
      return;
    case "table":
      sink.flush();
      sink.blocks.push(convertTable(el, ctx, settings));
      return;
    case "dl":
      sink.flush();
      sink.blocks.push(...convertDefinitionList(el, ctx, settings));
      return;
    case "details": {
      // A collapsible section: its summary, as inline content, becomes its first block, a paragraph; the rest follows.
      sink.flush();
      const summary = el.children.find((c) => c.type === "el" && c.tag === "summary") as HElement | undefined;
      const head = new Sink(settings);
      convertNodes(summary?.children ?? [], head, ctx, settings);
      head.flush();
      const inner = new Sink(settings);
      convertNodes(el.children.filter((c) => c !== summary), inner, ctx, settings);
      inner.flush();
      const content = head.blocks.flatMap((b) => (b.type === "p" || b.type === "h" ? b.content : []));
      sink.blocks.push({ type: "quote", details: el.attrs.open !== undefined ? "open" : "closed", blocks: [{ type: "p", content }, ...finishBlocks(inner.blocks)] });
      return;
    }
    case "blockquote": {
      sink.flush();
      const inner = new Sink(settings);
      convertNodes(el.children, inner, ctx, settings);
      inner.flush();
      const blocks = finishBlocks(inner.blocks);
      if (blocks.length > 0) sink.blocks.push({ type: "quote", blocks });
      return;
    }
    case "pre": {
      sink.flush();
      if (el.children.some((child) => child.type === "el" && (child.tag === "table" || child.tag === "ul" || child.tag === "ol"))) {
        // A wrapper that merely holds a table or list (some browsers wrap copied cells this way) is not code.
        convertNodes(el.children, sink, ctx, settings);
        sink.flush();
        return;
      }
      const inner = new Sink(settings);
      convertNodes(el.children, inner, { ...ctx, pre: true }, settings);
      let value = "";
      for (const item of inner.run) value += item.type === "text" ? item.text : item.type === "br" ? "\n" : "";
      value = value.replace(/^\n/, "");
      // The language, from `language-x` or `lang-x` in the class of the pre or of the code inside it.
      const code = el.children.find((c) => c.type === "el" && c.tag === "code") as HElement | undefined;
      const lang = /(?:^|\s)lang(?:uage)?-([a-z0-9+#.-]{1,32})(?=\s|$)/i.exec(`${el.attrs.class ?? ""} ${code?.attrs.class ?? ""}`)?.[1]?.toLowerCase();
      if (value.trim() !== "" || settings.keepEmpty) sink.blocks.push({ type: "pre", text: value, ...(lang ? { lang } : {}) });
      return;
    }
    case "a": {
      const href = safeUrl(settings.addLinkScheme ? withHostScheme(el.attrs.href) : el.attrs.href, settings.schemes);
      const change = styleMarks(el, ctx, settings);
      const newTab = (el.attrs.target ?? "").toLowerCase() === "_blank";
      // Link types from the allowed list. `noopener noreferrer` are not kept: they matter only for a new tab, where they are always written.
      const rel = (el.attrs.rel ?? "").toLowerCase().split(/\s+/).filter((t) => LINK_REL.test(t)).join(" ");
      const title = el.attrs.title?.trim();
      if (href !== undefined) change.add.push({ type: "link", href, ...(newTab ? { newTab } : {}), ...(title ? { title } : {}), ...(rel ? { rel } : {}) });
      // An anchor (`<a id>` or the old `<a name>`) becomes the id of the paragraph or heading it is in, if that has none.
      sink.anchor ??= anchorOf(el.attrs.id ?? el.attrs.name, settings);
      // A link with no usable address is plain text, never an empty anchor. Its underline was the link's styling either way.
      convertNodes(el.children, sink, withMarks(ctx, change, { inLink: true }), settings);
      return;
    }
  }

  if (tag === "q") {
    // A short quotation is the words in typographic quotes: the quote marks are text, so they survive where the element would not.
    const inner = withMarks(ctx, styleMarks(el, ctx, settings));
    sink.text("\u201c", inner.marks, ctx.pre);
    convertNodes(el.children, sink, inner, settings);
    sink.text("\u201d", inner.marks, ctx.pre);
    return;
  }
  if (CONTAINERS.has(tag)) {
    sink.flush();
    convertNodes(el.children, sink, withMarks(ctx, styleMarks(el, ctx, settings)), settings);
    sink.flush();
    return;
  }
  // Inline marks, spans, fonts, and unknown or custom elements, which are unwrapped.
  convertNodes(el.children, sink, withMarks(ctx, styleMarks(el, ctx, settings)), settings);
}

function listStyleOf(el: HElement): string | undefined {
  const fromStyle = parseStyle(el.attrs.style).get("list-style-type");
  const type = el.attrs.type;
  const mapped = type ? ({ a: "lower-alpha", A: "upper-alpha", i: "lower-roman", I: "upper-roman", "1": "decimal" } as Record<string, string>)[type] : undefined;
  const style = (fromStyle ?? mapped)?.toLowerCase();
  return style && /^[a-z-]+$/.test(style) && !/^(initial|inherit|unset|revert|none)$/.test(style) ? style : undefined;
}

/** Whether a node is the checkbox of a task: an `<input type="checkbox">`. */
const isCheckbox = (n: HNode): boolean => n.type === "el" && n.tag === "input" && (n.attrs.type ?? "").toLowerCase() === "checkbox";

/**
 * Whether a list item is a task, and if so whether it is done, in the forms found in the wild:
 *   - a checkbox first in the item, bare or inside the item's first wrapper (a label, paragraph or span): done when it has `checked`;
 *   - `aria-checked` or `data-checked` on the item (true or false);
 *   - a class of `checked` / `task-done` (done), or `unchecked` (not done).
 * The checkbox is taken out of the nodes, since it is the item's state, not its text.
 */
function taskOf(li: HElement): { checked: boolean; children: HNode[] } | undefined {
  const own = (li.attrs["aria-checked"] ?? li.attrs["data-checked"] ?? "").toLowerCase();
  const classes = (li.attrs.class ?? "").toLowerCase().split(/\s+/);
  const fromMarkup = own === "true" || classes.includes("checked") || classes.includes("task-done") ? true : own === "false" || classes.includes("unchecked") ? false : undefined;
  const kids = li.children;
  const at = kids.findIndex((n) => !isBlank(n));
  const first = at === -1 ? undefined : kids[at];
  if (first && isCheckbox(first)) return { checked: "checked" in (first as HElement).attrs, children: [...kids.slice(0, at), ...kids.slice(at + 1)] };
  if (first && first.type === "el" && /^(label|p|span|div)$/.test(first.tag)) {
    const inner = first.children.findIndex((n) => !isBlank(n));
    const box = inner === -1 ? undefined : first.children[inner];
    if (box && isCheckbox(box)) {
      const wrapper: HElement = { ...first, children: [...first.children.slice(0, inner), ...first.children.slice(inner + 1)] };
      return { checked: "checked" in (box as HElement).attrs, children: [...kids.slice(0, at), wrapper, ...kids.slice(at + 1)] };
    }
  }
  return fromMarkup === undefined ? undefined : { checked: fromMarkup, children: kids };
}

function convertList(el: HElement, ctx: Ctx, settings: Settings, notes = false): L {
  const list: L = { type: el.tag === "ol" ? "ol" : "ul", items: [] };
  if (notes) list.notes = true;
  const start = el.tag === "ol" && el.attrs.start !== undefined ? Number.parseInt(el.attrs.start, 10) : NaN;
  if (Number.isFinite(start) && start !== 1 && start >= 0 && start < 100000) list.start = start;
  let style = listStyleOf(el);
  Object.assign(list, classOf(el, settings));
  for (const child of el.children) {
    if (child.type !== "el") continue;
    if (child.tag === "ul" || child.tag === "ol") {
      // A list placed directly inside a list belongs to the item before it.
      const nested = convertList(child, ctx, settings);
      const last = list.items[list.items.length - 1] ?? (list.items[list.items.push({ content: [], children: [], bare: true }) - 1] as Li);
      last.children.push(nested);
      continue;
    }
    if (child.tag !== "li") continue;
    const defn = settings.recognizers.map((r) => r.listItemStyle?.(child)).find((d) => d !== undefined);
    style ??= listStyleOf(child) ?? defn?.style;
    if (defn && list.items.length === 0 && el.tag !== (defn.type === "ol" ? "ol" : "ul")) list.type = defn.type;
    const inner = new Sink(settings);
    const task = taskOf(child);
    convertNodes(task ? task.children : child.children, inner, ctx, settings);
    inner.flush();
    const item: Li = { content: [], children: [] };
    if (task) item.checked = task.checked;
    // The item's text is its leading paragraphs (two paragraphs in one item stay two paragraphs). What comes after the first
    // block that is not a paragraph, whatever it is, is kept in order as the item's children.
    let leading = true;
    let paragraphs = 0;
    for (const block of inner.blocks) {
      if (leading && (block.type === "p" || block.type === "h")) {
        if (paragraphs++ > 0) item.content.push({ type: "br", paragraph: true });
        item.content.push(...block.content);
        continue;
      }
      leading = false;
      if (isList(block)) item.children.push(block);
      else item.children.push(...asChildren([block]));
    }
    item.content = normalizeInline(item.content);
    if (notes) {
      // The way back was taken out and left the space before it.
      const tail = item.content[item.content.length - 1];
      if (tail?.type === "text") item.content = normalizeInline([...item.content.slice(0, -1), { ...tail, text: tail.text.trimEnd() }]);
      const id = noteId(child.attrs["data-note"], false) ?? noteId(child.attrs.id, true);
      if (id !== undefined) item.id = id;
    }
    // An item with no text that holds a nested list shows a marker unless its style says it does not.
    if (item.content.length === 0 && !task && item.children.length > 0 && /list-style(-type)?\s*:\s*none/i.test(child.attrs.style ?? "")) item.bare = true;
    const level = levelOf(child.attrs["data-aria-level"] ?? child.attrs["aria-level"]);
    if (level !== undefined) item.level = level;
    const listId = child.attrs["data-listid"];
    if (listId !== undefined) item.listId = listId;
    list.items.push(item);
  }
  if (style) list.style = style;
  return list;
}

/**
 * A definition list: terms (`dt`) and details (`dd`), possibly wrapped in `div`s. An entry that holds more than text (a list, a
 * table) cannot be an entry, so then the list is read as plain blocks, one after the other, and nothing is lost.
 */
function convertDefinitionList(el: HElement, ctx: Ctx, settings: Settings): Out[] {
  const entries: { kind: "term" | "detail"; content: Inline[] }[] = [];
  const flat: Out[] = [];
  let plain = true;
  const visit = (nodes: readonly HNode[]): void => {
    for (const node of nodes) {
      if (node.type !== "el") continue;
      if (node.tag === "div") visit(node.children);
      if (node.tag !== "dt" && node.tag !== "dd") continue;
      const inner = new Sink({ ...settings, keepEmpty: false });
      convertNodes(node.children, inner, ctx, settings);
      inner.flush();
      flat.push(...inner.blocks);
      const content: Inline[] = [];
      for (const block of inner.blocks) {
        if (block.type === "p" || block.type === "h") content.push(...(content.length > 0 ? [{ type: "br" } as Inline] : []), ...block.content);
        else plain = false;
      }
      entries.push({ kind: node.tag === "dt" ? "term" : "detail", content: normalizeInline(content) });
    }
  };
  visit(el.children);
  if (!plain) return flat;
  return entries.length > 0 ? [{ type: "dl", entries }] : [];
}

const blankNodes = (nodes: readonly HNode[]): boolean =>
  nodes.every((n) => (n.type === "text" ? n.text.trim() === "" : n.tag !== "img" && blankNodes(n.children)));

/** The empty row of no height a word processor writes after a table to size columns that do not line up: layout, not content. */
const isSizingRow = (row: HElement): boolean => (row.attrs.height ?? "").trim() === "0" && blankNodes(row.children);

function convertTable(el: HElement, ctx: Ctx, settings: Settings): Block {
  const rowEls: HElement[] = [];
  const collect = (nodes: readonly HNode[]): void => {
    for (const n of nodes) {
      if (n.type !== "el") continue;
      if (n.tag === "tr" && !isSizingRow(n)) rowEls.push(n);
      else if (n.tag === "thead" || n.tag === "tbody" || n.tag === "tfoot") collect(n.children);
    }
  };
  collect(el.children);
  const span = (value: string | undefined, max: number): number => {
    const n = value === undefined ? 1 : Number.parseInt(value, 10);
    return Number.isFinite(n) && n >= 1 ? Math.min(n, max) : 1;
  };
  const rows: TableCell[][] = [];
  const keptEls: HElement[] = [];
  let reach = 0;
  for (const row of rowEls) {
    const cells: TableCell[] = [];
    for (const cell of row.children) {
      if (cell.type !== "el" || (cell.tag !== "td" && cell.tag !== "th")) continue;
      const inner = new Sink({ ...settings, keepEmpty: false });
      // Marks set on the row or on the cell itself (a bold header cell, say) apply to what the cell holds.
      // A cell's own background is the cell's, not a highlight on its text.
      const own = styleMarks(cell, ctx, settings);
      const cellCtx = withMarks(withMarks(ctx, styleMarks(row, ctx, settings)), settings.allowStyles ? { ...own, add: own.add.filter((m) => m.type !== "background") } : own);
      convertNodes(cell.children, inner, cellCtx, settings);
      inner.flush();
      let blocks = finishBlocks(inner.blocks);
      if (blocks.length === 0) blocks = [{ type: "p", content: [] }];
      // The cell's own alignment is that of the paragraphs in it that say none.
      const align = alignOf(cell, settings);
      if (align) blocks = blocks.map((b) => ((b.type === "p" || b.type === "h") && !b.align ? { ...b, align } : b));
      cells.push({ header: cell.tag === "th", colspan: span(cell.attrs.colspan, 100), rowspan: span(cell.attrs.rowspan, 100), blocks, ...(settings.allowStyles ? cellLook(cell) : {}) } as TableCell);
    }
    // An empty row stays when a cell from a row above reaches into it (a merge down a column leaves such rows).
    if (cells.length > 0 || rows.length < reach) {
      for (const c of cells) reach = Math.max(reach, rows.length + c.rowspan);
      rows.push(cells);
      keptEls.push(row);
    }
  }
  const padded = padRows(rows);
  const widths = columnWidths(el, padded);
  const heights = settings.allowStyles ? rowHeights(keptEls) : undefined;
  const caption = el.children.find((n): n is HElement => n.type === "el" && n.tag === "caption");
  const name = caption && inlineText(inlineOf(caption.children, ctx, settings)).trim().slice(0, 1000);
  const width = widthOf(el);
  // Where it sits: auto margins (as written out), else the old `align` attribute; `text-align` aligns the content, not the table.
  const style = parseStyle(el.attrs.style);
  const align = settings.allowStyles && style.get("margin-left") === "auto" ? (style.get("margin-right") === "auto" ? "center" : "right") : settings.allowStyles ? el.attrs.align?.toLowerCase() : undefined;
  return {
    type: "table", rows: padded, ...(widths ? { widths } : {}), ...(heights ? { heights } : {}), ...classOf(el, settings),
    ...(name ? { caption: name } : {}), ...(width ? { width } : {}), ...(align === "center" || align === "right" ? { align } : {}),
  };
}

/** A width from an attribute or a style, in the forms the model accepts (a bare number is pixels). */
function widthOf(el: HElement): string | null {
  const raw = (parseStyle(el.attrs.style).get("width") ?? el.attrs.width ?? "").trim().toLowerCase();
  const value = /^\d+(\.\d+)?$/.test(raw) ? `${raw}px` : raw;
  return COLUMN_WIDTH.test(value) ? value : null;
}

/** A cell's background color, lines and vertical alignment, from its style: only plain colors; the lines `parseLine` understands, all round or side by side. */
function cellLook(cell: HElement): Partial<TableCell> {
  const style = parseStyle(cell.attrs.style);
  const out: { -readonly [K in keyof TableCell]?: TableCell[K] } = {};
  const bg = (style.get("background-color") ?? style.get("background") ?? cell.attrs.bgcolor ?? "").trim().toLowerCase();
  if (bg && COLOR_VALUE.test(bg) && bg !== "transparent" && bg !== "none") out.background = bg;
  const valign = (style.get("vertical-align") ?? cell.attrs.valign ?? "").toLowerCase();
  if (/^(top|middle|bottom)$/.test(valign)) out.valign = valign as "top";
  const all = parseLine(style.get("border"));
  const sides = Object.fromEntries(SIDES.map((side) => [side, parseLine(style.get(`border-${side}`))])) as Record<Side, Line>;
  if (SIDES.some((side) => sides[side] !== undefined)) {
    // Sides said one by one, over whatever was said for all of them.
    const said = Object.fromEntries(SIDES.filter((side) => sides[side] !== undefined).map((side) => [side, sides[side]])) as Partial<Record<Side, Line>>;
    const lines = withSides({ header: false, colspan: 1, rowspan: 1, blocks: [], ...(all !== undefined ? { border: all } : {}) }, said);
    if (lines.border !== undefined) out.border = lines.border;
    if (lines.borders) out.borders = lines.borders;
  } else if (all !== undefined) out.border = all;
  return out;
}

/** The height a row asks for, from the row's style or the first cell's `height`, in the forms the model accepts. */
function rowHeightOf(row: HElement): string | null {
  const first = row.children.find((c): c is HElement => c.type === "el" && (c.tag === "td" || c.tag === "th"));
  for (const raw of [parseStyle(row.attrs.style).get("height"), parseStyle(first?.attrs.style).get("height"), row.attrs.height, first?.attrs.height]) {
    const v = (raw ?? "").trim().toLowerCase();
    if (v === "") continue;
    const px = /^\d+(\.\d+)?$/.test(v) ? `${v}px` : /^[\d.]+(pt|in|cm|mm|pc)$/.test(v) ? `${Math.round(lengthToPx(v))}px` : v;
    if (ROW_HEIGHT.test(px)) return px;
  }
  return null;
}

/** One height for each row kept, in order (an empty row that a cell above reaches into is kept), or undefined when no row asks for one. */
function rowHeights(kept: readonly HElement[]): (string | null)[] | undefined {
  const heights = kept.map(rowHeightOf);
  return heights.some((h) => h !== null) ? heights : undefined;
}

/** Column widths from `<colgroup>`, else from the cells of the first row that span one column. Undefined when none is given. */
function columnWidths(table: HElement, rows: readonly (readonly TableCell[])[]): string[] | undefined {
  const cols = rows.reduce((most, row) => Math.max(most, row.reduce((sum, cell) => sum + cell.colspan, 0)), 0);
  const widths: (string | null)[] = [];
  const visit = (nodes: readonly HNode[]): void => {
    for (const n of nodes) {
      if (n.type !== "el") continue;
      if (n.tag === "colgroup") visit(n.children);
      else if (n.tag === "col") {
        const span = Math.min(Math.max(Number.parseInt(n.attrs.span ?? "1", 10) || 1, 1), 100);
        for (let k = 0; k < span; k++) widths.push(widthOf(n));
      }
    }
  };
  visit(table.children);
  if (widths.length === 0) {
    // No column elements: the widths the first row's cells ask for, where each cell is one column wide.
    const firstRow = [...table.children].flatMap((n) => (n.type === "el" && n.tag === "tr" ? [n] : n.type === "el" && /^(thead|tbody|tfoot)$/.test(n.tag) ? n.children.filter((c): c is HElement => c.type === "el" && c.tag === "tr") : []))[0];
    if (firstRow) for (const cell of firstRow.children) if (cell.type === "el" && (cell.tag === "td" || cell.tag === "th")) {
      const span = Math.min(Math.max(Number.parseInt(cell.attrs.colspan ?? "1", 10) || 1, 1), 100);
      if (span === 1) widths.push(widthOf(cell)); else for (let k = 0; k < span; k++) widths.push(null);
    }
  }
  const out = Array.from({ length: cols }, (_, i) => widths[i] ?? null);
  return out.some((w) => w !== null) ? out as string[] : undefined;
}

/** Makes every row the same logical width, counting column spans and cells that rows above reach down into. */
function padRows(rows: TableCell[][]): TableCell[][] {
  const reach: number[] = [];
  const widths = rows.map((cells) => {
    let col = 0;
    let used = 0;
    for (const cell of cells) {
      while ((reach[col] ?? 0) > 0) { col++; used++; }
      for (let k = 0; k < cell.colspan; k++) reach[col + k] = cell.rowspan;
      col += cell.colspan;
      used += cell.colspan;
    }
    while ((reach[col] ?? 0) > 0) { col++; used++; }
    for (let k = 0; k < reach.length; k++) if ((reach[k] ?? 0) > 0) reach[k] = (reach[k] as number) - 1;
    return used;
  });
  const widest = widths.reduce((most, w) => Math.max(most, w), 0);
  return rows.map((cells, i) => {
    const missing = widest - (widths[i] as number);
    return missing > 0 ? [...cells, ...Array.from({ length: missing }, (): TableCell => ({ header: false, colspan: 1, rowspan: 1, blocks: [{ type: "p", content: [] }] }))] : cells;
  });
}


const isList = (block: Out): block is L => block.type === "ul" || block.type === "ol";
const hinted = (list: L): boolean => list.items.length > 0 && list.items.every((item) => item.level !== undefined);

/** Merges runs of neighbouring lists whose items carry level hints, nests them by level, and strips internal hints. */
function finishBlocks(blocks: readonly Out[]): Block[] {
  const out: Block[] = [];
  let i = 0;
  while (i < blocks.length) {
    const block = blocks[i] as Out;
    if (!isList(block)) {
      out.push(block);
      i++;
      continue;
    }
    let j = i;
    if (hinted(block)) {
      for (let next = blocks[j + 1]; next && isList(next) && hinted(next); next = blocks[j + 1]) j++;
      out.push(...nestByLevel(blocks.slice(i, j + 1) as L[]));
    } else {
      out.push(freezeList(block, 0));
    }
    i = j + 1;
  }
  return out;
}

function nestByLevel(lists: readonly L[]): List[] {
  const result: L[] = [];
  const stack: L[] = [];
  const ids: (string | undefined)[] = [];
  for (const list of lists) {
    for (const item of list.items) {
      const level = item.level as number;
      while (stack.length > level) {
        stack.pop();
        ids.pop();
      }
      // A different kind of list (or a different list identifier) at the same level starts a new list there.
      if (stack.length === level && (stack[level - 1]?.type !== list.type || ids[level - 1] !== item.listId)) {
        stack.pop();
        ids.pop();
      }
      // A deeper level than the current depth opens lists under the last item of the list above.
      while (stack.length < level) {
        const fresh: L = { type: list.type, items: [] };
        const parent = stack[stack.length - 1];
        if (parent) {
          const host = parent.items[parent.items.length - 1] ?? (parent.items[parent.items.push({ content: [], children: [], bare: true }) - 1] as Li);
          host.children.push(fresh);
        } else {
          result.push(fresh);
        }
        if (list.style !== undefined && stack.length === level - 1) fresh.style = list.style;
        if (list.start !== undefined && stack.length === level - 1 && item === list.items[0]) fresh.start = list.start;
        stack.push(fresh);
        ids.push(item.listId);
      }
      (stack[stack.length - 1] as L).items.push({ content: item.content, children: item.children, ...(item.checked !== undefined ? { checked: item.checked } : {}) });
    }
  }
  return result.map((l) => freezeList(l, 0));
}

function freezeList(list: L, depth: number): List {
  const items: ListItem[] = list.items.map((item) => ({ content: item.content, children: item.children.map((child): ItemChild => (child.type === "ul" || child.type === "ol" ? freezeList(child as L, depth + 1) : child)), ...(item.checked !== undefined ? { checked: item.checked } : {}), ...(item.id !== undefined ? { id: item.id } : {}), ...(item.bare ? { bare: true as const } : {}) }));
  const style = list.style !== undefined && list.style !== DEFAULT_MARKER(list.type, depth) ? list.style : undefined;
  return { type: list.type, ...(list.notes ? { notes: true as const } : {}), ...(list.class ? { class: list.class } : {}), ...(list.start !== undefined ? { start: list.start } : {}), ...(style !== undefined ? { style } : {}), items };
}

/**
 * Safari writes the space at the start or end of a run of text as a non-breaking space when it rewrites copied markup (it
 * also writes every element's computed style into it, which is how the markup is recognized). A single non-breaking space
 * at either edge of a text run, or alone in one, is such a space and becomes a plain one. Non-breaking spaces inside a run
 * of text, and runs of them, are left as they are.
 */
function repairRewrittenSpaces(nodes: HNode[]): HNode[] {
  return nodes.map((node): HNode => {
    if (node.type === "el") return { ...node, children: repairRewrittenSpaces(node.children) };
    let text = node.text;
    if (text === "\u00a0") return { type: "text", text: " " };
    if (/^\u00a0(?![\u00a0 ])/.test(text)) text = ` ${text.slice(1)}`;
    if (/(?<![\u00a0 ])\u00a0$/.test(text)) text = `${text.slice(0, -1)} `;
    return text === node.text ? node : { type: "text", text };
  });
}

/** Converts markup to blocks. Empty input gives no blocks. */
export function importBlocks(html: string, options: ImportOptions = {}): Block[] {
  const settings: Settings = {
    allowStyles: (options.styles ?? "allowlist") === "allowlist",
    schemes: new Set(options.linkSchemes ?? DEFAULT_LINK_SCHEMES),
    addLinkScheme: options.addLinkScheme ?? false,
    keepEmpty: options.keepEmptyBlocks ?? false,
    ids: options.keepIds ?? true,
    maxData: options.maxDataImageLength ?? CONTENT_PROFILES.standard.maxDataImageLength,
    relative: options.relativeImages ?? true,
    svg: options.sanitizeSvg,
    recognizers: options.recognizers ?? [],
    cls: options.blockClass,
    font: options.fontValue,
    embed: options.embedSrc,
  };
  const maxInput = options.maxInputLength ?? CONTENT_PROFILES.standard.maxInputLength;
  if (html.length > maxInput) {
    options.onLimit?.({ limit: "maxInputLength", max: maxInput, length: html.length });
    return [];
  }
  // Content never throws: whatever goes wrong inside, the content is left out and the host is told.
  try {
    const sink = new Sink(settings);
    const tree = parseHtml(html, options.maxDepth ?? CONTENT_PROFILES.standard.maxDepth);
    convertNodes(/-webkit-text-stroke-width/.test(html) ? repairRewrittenSpaces(tree) : tree, sink, { marks: [], inLink: false, pre: false }, settings);
    sink.flush();
    return finishBlocks(sink.blocks);
  } catch (error) {
    options.onError?.(error);
    return [];
  }
}

export function importHtml(html: string, options: ImportOptions = {}): Doc {
  const blocks = importBlocks(html, { keepEmptyBlocks: true, ...options });
  // Something to type in: a document of only rules (or nothing) gets an empty paragraph at the end.
  return blocks.some((b) => b.type !== "hr" && b.type !== "embed") ? { blocks } : fixup({ blocks });
}

/** Plain text: a blank line starts a paragraph, a single line break stays a line break, spaces are kept. */
export function importText(value: string): Block[] {
  const normalized = decodeLineBreaks(value);
  if (normalized.trim() === "") return [];
  return normalized.split(/\n(?:[ \t]*\n)+/).filter((part) => part.trim() !== "").map((part): Paragraph => {
    const content: Inline[] = [];
    part.split("\n").forEach((line, i) => {
      if (i > 0) content.push({ type: "br" });
      if (line !== "") content.push({ type: "text", text: line, marks: [] });
    });
    return { type: "p", content };
  });
}

const decodeLineBreaks = (value: string): string => value.replace(/\r\n?|\u2028|\u2029/g, "\n").replace(/^\n+|\n+$/g, "");

export { decodeEntities };

/** Checks an image address the same way the importer does: remote, or a raster image whose bytes match its type. */
export const checkImageSrc = (src: string, maxDataLength = 12_000_000, sanitizeSvg?: ImportOptions["sanitizeSvg"], relative = true): string | undefined =>
  safeImageSrc(src, { maxData: maxDataLength, svg: sanitizeSvg, relative });
