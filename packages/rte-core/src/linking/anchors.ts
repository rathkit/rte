// Anchors and heading ids, read from the document model alone: which places a link can lead to, the id each heading has or would be
// given, and a table of contents. Nothing here imports the editor, so it runs on a server too.
import type { Block, Doc, Heading, Inline, Paragraph } from "../model.ts";

type TextBlock = Paragraph | Heading;

/** A place in the document a link can lead to (`#id`). */
export interface AnchorTarget {
  readonly id: string;
  /** The words of the heading or paragraph. */
  readonly text: string;
  /** The heading level, or 0 for a paragraph with an anchor. */
  readonly level: number;
  /** Whether the id is stored in the document (true) or is the one the heading would be given (false). */
  readonly stored: boolean;
  readonly block: Paragraph | Heading;
}

/** One heading of a table of contents. */
export interface TocEntry {
  readonly level: number;
  readonly text: string;
  /**
   * Its id: the stored one, or the one it would be given (the same one `linking` stores when a link points to it). An id that is not
   * stored is not in the HTML: store them with `withHeadingIds(doc)` before writing the document out.
   */
  readonly id: string;
}

/** Every paragraph and heading, in document order: in quotes, list items and table cells too. */
export function eachTextBlock(blocks: readonly Block[], visit: (block: Paragraph | Heading) => void): void {
  for (const block of blocks) {
    if (block.type === "p" || block.type === "h") visit(block);
    else if (block.type === "quote") eachTextBlock(block.blocks, visit);
    else if (block.type === "ul" || block.type === "ol") for (const item of block.items) eachTextBlock(item.children, visit);
    else if (block.type === "table") for (const row of block.rows) for (const cell of row) eachTextBlock(cell.blocks, visit);
  }
}

/** The words of inline content, without images or notes. */
export const wordsOf = (content: readonly Inline[]): string => content.map((n) => (n.type === "text" ? n.text : n.type === "br" ? " " : "")).join("").replace(/\s+/g, " ").trim();

/**
 * The id a heading with these words is given: lower case, accents taken off, anything but letters and digits made a single `-`, at most
 * 60 characters, starting with a letter (`h-` is put in front otherwise, and in front of what would look like a footnote's id).
 */
export function slugOf(text: string): string {
  const slug = text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 60).replace(/^-+|-+$/g, "");
  return /^[a-z]/.test(slug) && !/^fn(ref)?-/.test(slug) ? slug : `h-${slug || "section"}`;
}

/**
 * The places a link can lead to, in document order: every heading (with its stored id, or the one it would be given) and every paragraph
 * with an anchor. A generated id never repeats one in use: `-2`, `-3` and so on are added.
 */
export function anchorTargets(doc: Doc): AnchorTarget[] {
  const used = new Set<string>();
  eachTextBlock(doc.blocks, (b) => { if (b.id) used.add(b.id); });
  const out: AnchorTarget[] = [];
  eachTextBlock(doc.blocks, (block) => {
    const text = wordsOf(block.content);
    const level = block.type === "h" ? block.level : 0;
    if (block.id) out.push({ id: block.id, text, level, stored: true, block });
    else if (block.type === "h" && text) {
      const base = slugOf(text);
      let id = base;
      for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
      used.add(id);
      out.push({ id, text, level, stored: false, block });
    }
  });
  return out;
}

/** The headings of a document, with their ids, for a table of contents. Headings with no words are left out. */
export const tableOfContents = (doc: Doc): TocEntry[] =>
  anchorTargets(doc).filter((t) => t.level > 0).map(({ level, text, id }) => ({ level, text, id }));

/** The document with `fn` applied to each paragraph and heading; blocks that come back the same are kept, so nothing else is copied. */
export function mapTextBlocks(doc: Doc, fn: (block: TextBlock, top: number) => TextBlock): Doc {
  let top = 0;
  const list = (blocks: readonly Block[]): readonly Block[] => {
    let changed = false;
    const out = blocks.map((block): Block => {
      const next = one(block);
      changed ||= next !== block;
      return next;
    });
    return changed ? out : blocks;
  };
  const one = (block: Block): Block => {
    if (block.type === "p" || block.type === "h") return fn(block, top);
    if (block.type === "quote") { const blocks = list(block.blocks); return blocks === block.blocks ? block : { ...block, blocks }; }
    if (block.type === "ul" || block.type === "ol") {
      let changed = false;
      const items = block.items.map((item) => { const children = list(item.children); if (children === item.children) return item; changed = true; return { ...item, children: children as typeof item.children }; });
      return changed ? { ...block, items } : block;
    }
    if (block.type === "table") {
      let changed = false;
      const rows = block.rows.map((row) => row.map((cell) => { const blocks = list(cell.blocks); if (blocks === cell.blocks) return cell; changed = true; return { ...cell, blocks }; }));
      return changed ? { ...block, rows } : block;
    }
    return block;
  };
  let blocks = doc.blocks;
  const out = doc.blocks.map((block, i) => { top = i; return one(block); });
  if (out.some((b, i) => b !== doc.blocks[i])) blocks = out;
  return blocks === doc.blocks ? doc : { ...doc, blocks };
}


/**
 * The document with every heading's id stored: the ones `tableOfContents` and `anchorTargets` report for headings that have none.
 * Call it before writing the document out when a table of contents made from it must lead somewhere.
 */
export function withHeadingIds(doc: Doc): Doc {
  const given = new Map<TextBlock, string>();
  for (const t of anchorTargets(doc)) if (!t.stored) given.set(t.block, t.id);
  return mapTextBlocks(doc, (b) => { const id = given.get(b); return id ? { ...b, id } : b; });
}
