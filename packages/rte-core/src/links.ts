// Setting and removing links on a selection.
import { inlineLength, normalizeInline, type Doc, type Inline, type Mark } from "./model.ts";
import { insertText, marksAt, sliceInline } from "./edit.ts";
import { safeUrl } from "./import.ts";
import { comparePath, getContent, isCollapsed, pathKey, selectedContainers, setContent, type EditResult, type Path, type Selection } from "./path.ts";

const DEFAULT_SCHEMES = new Set(["http", "https", "mailto", "tel"]);

/** A link mark. */
export type LinkMark = Extract<Mark, { type: "link" }>;

const linkOf = (node: Inline | undefined): LinkMark | undefined =>
  node?.type === "text" ? (node.marks.find((m) => m.type === "link") as LinkMark | undefined) : undefined;

/** The offsets of the link that covers a caret position, if any: the text before the caret decides, then the text after. */
function linkRunAt(content: readonly Inline[], offset: number): { from: number; to: number; link: LinkMark } | undefined {
  let pos = 0;
  for (const node of content) {
    const length = node.type === "text" ? node.text.length : 1;
    const link = linkOf(node);
    if (link && ((pos < offset && offset <= pos + length) || (offset === 0 && pos === 0))) {
      // Grow the run over neighbouring text that carries the same link.
      let from = pos;
      let to = pos + length;
      let at = 0;
      for (const other of content) {
        const size = other.type === "text" ? other.text.length : 1;
        if (linkOf(other)?.href === link.href) {
          if (at + size === from) from = at;
          if (at === to) to = at + size;
        }
        at += size;
      }
      return { from, to, link };
    }
    pos += length;
  }
  return undefined;
}

/** The link at the selection: at the caret, or on the selected text if it is all one link. */
export function linkMarkAt(doc: Doc, sel: Selection): LinkMark | undefined {
  const content = getContent(doc, sel.focus.path);
  if (isCollapsed(sel)) return linkRunAt(content, sel.focus.offset)?.link;
  if (pathKey(sel.anchor.path) !== pathKey(sel.focus.path)) return undefined;
  const links = sliceInline(content, Math.min(sel.anchor.offset, sel.focus.offset), Math.max(sel.anchor.offset, sel.focus.offset)).map(linkOf);
  const first = links[0];
  return first && links.every((l) => l?.href === first.href) ? first : undefined;
}

/** The address of the link at the selection: at the caret, or on the selected text if it is all one link. */
export const linkAt = (doc: Doc, sel: Selection): string | undefined => linkMarkAt(doc, sel)?.href;

/**
 * The words a link at the selection shows: the whole link's text at a caret inside one, else the selected text. Undefined when the
 * selection crosses containers or holds something that is not text.
 */
export function linkTextAt(doc: Doc, sel: Selection): string | undefined {
  if (pathKey(sel.anchor.path) !== pathKey(sel.focus.path)) return undefined;
  const content = getContent(doc, sel.focus.path);
  const run = isCollapsed(sel) ? linkRunAt(content, sel.focus.offset) : undefined;
  const from = run ? run.from : Math.min(sel.anchor.offset, sel.focus.offset);
  const to = run ? run.to : Math.max(sel.anchor.offset, sel.focus.offset);
  const nodes = sliceInline(content, from, to);
  return nodes.every((n) => n.type === "text") ? nodes.map((n) => (n as { text: string }).text).join("") : undefined;
}

/**
 * Sets a link on the selected text, or removes it when `link` is undefined. With a caret inside a link, the whole link is
 * edited. `link` is an address, checked against the default schemes (an address they refuse sets nothing), or a link mark
 * the caller has already checked. `text`, when given and different, replaces the words of the link (one container only); at a
 * caret outside a link, the link is inserted there with `text` (or its address) as its words.
 */
export function setLink(doc: Doc, sel: Selection, link: string | LinkMark | undefined, newTab = false, text?: string): EditResult {
  const mark: LinkMark | undefined = typeof link === "string" ? (() => {
    const href = safeUrl(link, DEFAULT_SCHEMES);
    return href === undefined ? undefined : { type: "link", href, ...(newTab ? { newTab: true } : {}) };
  })() : link;
  if (link !== undefined && mark === undefined) return { doc, selection: sel };
  const content = getContent(doc, sel.focus.path);
  const run = isCollapsed(sel) ? linkRunAt(content, sel.focus.offset) : undefined;
  // New words: put in place of the link (or the selected text, or at the caret), carrying the link and the marks of the text they replace.
  if (mark && ((isCollapsed(sel) && !run) || (text && text !== linkTextAt(doc, sel)))) {
    const where = run ? { anchor: { path: sel.focus.path, offset: run.from }, focus: { path: sel.focus.path, offset: run.to } } : sel;
    if (pathKey(where.anchor.path) === pathKey(where.focus.path)) {
      const at = Math.min(where.anchor.offset, where.focus.offset);
      return insertText(doc, where, text || mark.href, [mark, ...marksAt(content, at + (isCollapsed(where) ? 0 : 1))]);
    }
  }
  let next = doc;
  const apply = (path: Path, from: number, to: number): void => {
    const content = getContent(next, path);
    if (from >= to) return;
    const middle = sliceInline(content, from, to).map((node): Inline => {
      if (node.type !== "text") return node;
      const marks = node.marks.filter((m) => m.type !== "link");
      return { ...node, marks: mark ? [mark, ...marks] : marks };
    });
    next = setContent(next, path, normalizeInline([...sliceInline(content, 0, from), ...middle, ...sliceInline(content, to)]));
  };
  if (isCollapsed(sel)) {
    if (run) apply(sel.focus.path, run.from, run.to);
    return { doc: next, selection: sel };
  }
  const paths = selectedContainers(doc, sel);
  const forward = comparePath(sel.anchor.path, sel.focus.path) < 0 || (comparePath(sel.anchor.path, sel.focus.path) === 0 && sel.anchor.offset <= sel.focus.offset);
  const start = forward ? sel.anchor : sel.focus;
  const end = forward ? sel.focus : sel.anchor;
  paths.forEach((path, i) => apply(path, i === 0 ? start.offset : 0, i === paths.length - 1 ? end.offset : inlineLength(getContent(doc, path))));
  return { doc: next, selection: sel };
}
