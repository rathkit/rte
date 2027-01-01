// Draws a document into a DOM element, and maps between DOM selections and document positions.
// Every container (paragraph, heading, code block, list item) carries `data-rte="<path>"`; that is how the
// view finds a container again. The attributes live only in the editing surface, never in saved HTML.
import { lineCss, SIDES } from "../cellborder.ts";
import { embedShape, httpsAddress } from "../embed.ts";
import { headerScope, type Block, type CellBorder, type Doc, type Inline, type List, type Mark, type TableCell } from "../model.ts";
import { idsOf } from "../notes.ts";
import { pathKey, type Path, type Pos } from "../path.ts";
import { runsCode } from "../url.ts";

const BLOCK_TAGS = new Set(["UL", "OL", "DL", "DT", "DD", "TABLE", "P", "DIV", "H1", "H2", "H3", "H4", "H5", "H6", "BLOCKQUOTE", "DETAILS", "PRE", "HR", "LI"]);
const MARK_ORDER = ["link", "bold", "italic", "underline", "strike", "code", "sup", "sub", "highlight", "color", "background", "fontFamily", "fontSize", "class"] as const;
const MARK_TAG = { bold: "strong", italic: "em", underline: "u", strike: "s", code: "code", sup: "sup", sub: "sub", highlight: "mark" } as const;

function wrap(inner: Node, mark: Mark): Node {
  let el: HTMLElement;
  switch (mark.type) {
    case "link":
      el = document.createElement("a");
      if (!runsCode(mark.href)) el.setAttribute("href", mark.href);
      el.setAttribute("rel", `noopener noreferrer ${mark.rel ?? ""}`.trim());
      if (mark.title) el.setAttribute("title", mark.title);
      if (mark.newTab) el.setAttribute("target", "_blank");
      break;
    case "color": el = document.createElement("span"); el.style.color = mark.value; break;
    case "background": el = document.createElement("span"); el.style.backgroundColor = mark.value; break;
    case "fontFamily": el = document.createElement("span"); el.style.fontFamily = mark.value; break;
    case "fontSize": el = document.createElement("span"); el.style.fontSize = mark.value; break;
    case "class": el = document.createElement("span"); el.className = mark.value; break;
    default: el = document.createElement(MARK_TAG[mark.type]);
  }
  el.appendChild(inner);
  return el;
}

function placeholder(): HTMLElement {
  const br = document.createElement("br");
  br.setAttribute("data-rte-ph", "");
  return br;
}

/** An edit that changes no more blocks than this draws each into the element it had. */
const IN_PLACE = 8;

/**
 * Above this many top-level blocks they are drawn in groups, each group an element of its own that the browser skips layout and paint
 * for while it is off screen (below it the blocks are the root's own children). One element to look after for every GROUP blocks, not
 * one for each, is what keeps scrolling and an edit cheap in a very long document; they stay searchable and selectable.
 */
const LARGE_DOCUMENT = 200;
/** Blocks in a group when a document is drawn. An edit leaves the others' groups as they are, so a group may grow to twice this (then it is split) or empty (then it goes). */
const GROUP = 100;

/** Whether an element is one of the groups the top-level blocks of a long document are drawn in. */
export const isGroup = (node: Node | null): node is HTMLElement => node instanceof HTMLElement && node.hasAttribute("data-rte-group");

function newGroup(): HTMLElement {
  const group = document.createElement("div");
  group.setAttribute("data-rte-group", "");
  group.style.contentVisibility = "auto";
  group.style.setProperty("contain-intrinsic-block-size", "auto 250em");
  return group;
}

/**
 * The words the writing area says to assistive technology, by stable id, in English: the name of a footnote list, of a task's checkbox,
 * and of a footnote reference (`{n}` is its number). Give others in the editor's `messages` option.
 */
export const CONTENT_MESSAGES = {
  "content.notes": "Notes", "content.done": "Done", "content.footnote": "Footnote {n}",
  "content.embed": "Embedded content from {host}: {title}", "content.load": "Load",
} as const;

export interface RenderOptions {
  /** Draw `http` and `https` images with their real address. Off by default: a pasted image never causes a request. */
  readonly loadRemoteImages: boolean;
  /** Words over `CONTENT_MESSAGES`, by the same ids. Other keys are not read. */
  readonly messages?: Readonly<Record<string, unknown>>;
}

const say = (options: RenderOptions, key: keyof typeof CONTENT_MESSAGES): string => {
  const given = options.messages?.[key];
  return typeof given === "string" ? given : CONTENT_MESSAGES[key];
};

const isRemote = (src: string): boolean => /^https?:/i.test(src) || src.startsWith("//");

function renderInline(parent: HTMLElement, content: readonly Inline[], options: RenderOptions): void {
  for (const node of content) {
    if (node.type === "br") {
      parent.appendChild(document.createElement("br"));
      // A paragraph break leaves a gap, drawn by an empty element that is not text of the document.
      if (node.paragraph) {
        const gap = document.createElement("span");
        gap.setAttribute("data-rte-gap", "");
        gap.style.cssText = "display: block; height: 0.6em;";
        parent.appendChild(gap);
      }
    }
    else if (node.type === "note") {
      // The number is put in by renderDoc, which knows the order of the references. Not text of the document: one atom.
      const mark = document.createElement("sup");
      mark.setAttribute("data-rte-note", node.id);
      mark.setAttribute("contenteditable", "false");
      mark.setAttribute("role", "doc-noteref");
      parent.appendChild(mark);
    } else if (node.type === "image") {
      const img = document.createElement("img");
      // The address stays in the model. Without permission the view holds it in an attribute and loads nothing.
      if (isRemote(node.src) && !options.loadRemoteImages) img.setAttribute("data-rte-remote-src", node.src);
      else img.setAttribute("src", node.src);
      if (node.alt !== undefined) img.setAttribute("alt", node.alt);
      if (node.width !== undefined) img.setAttribute("width", String(node.width));
      if (node.height !== undefined) img.setAttribute("height", String(node.height));
      // A captioned image alone in its paragraph is placed by the paragraph, as the figure it is written as.
      const captioned = !!node.caption && content.length === 1;
      if (captioned) img.removeAttribute("data-rte-align");
      else if (node.align === "left") { img.style.cssText = "float: left; margin: 0 1em 0.5em 0;"; img.setAttribute("data-rte-align", "left"); }
      else if (node.align === "right") { img.style.cssText = "float: right; margin: 0 0 0.5em 1em;"; img.setAttribute("data-rte-align", "right"); }
      else if (node.align === "center") { img.style.cssText = "display: block; margin: 0 auto;"; img.setAttribute("data-rte-align", "center"); }
      parent.appendChild(img);
      // The caption of an image alone in its paragraph: drawn under it, but not text of the document (the mapping skips it).
      if (captioned && node.caption) {
        const caption = document.createElement("span");
        caption.setAttribute("data-rte-caption", "");
        caption.setAttribute("contenteditable", "false");
        caption.style.cssText = "display: block; font-size: 0.9em; opacity: 0.8;";
        caption.textContent = node.caption;
        parent.appendChild(caption);
      }
    } else {
      let out: Node = document.createTextNode(node.text);
      const sorted = [...node.marks].sort((a, b) => MARK_ORDER.indexOf(a.type) - MARK_ORDER.indexOf(b.type));
      for (let k = sorted.length - 1; k >= 0; k--) out = wrap(out, sorted[k] as Mark);
      parent.appendChild(out);
    }
  }
  // An empty container, or one ending in a line break, needs a placeholder so the caret has a line to sit on.
  const last = content[content.length - 1];
  if (!last || last.type === "br") parent.appendChild(placeholder());
}

/** `data-rte` holds the path inside the top-level block, without the block's own index (the block's place in the root gives that). */
function tag(name: string, path: Path): HTMLElement {
  const el = document.createElement(name);
  el.setAttribute("data-rte", pathKey(path.slice(1)));
  return el;
}

function renderList(list: List, path: readonly number[], options: RenderOptions): HTMLElement {
  const el = document.createElement(list.type);
  if (list.class) el.className = list.class;
  if (list.start !== undefined) el.setAttribute("start", String(list.start));
  if (list.style !== undefined) el.style.listStyleType = list.style;
  if (list.notes) { el.setAttribute("data-rte-notes", ""); el.setAttribute("role", "doc-endnotes"); el.setAttribute("aria-label", say(options, "content.notes")); }
  list.items.forEach((item, i) => {
    const itemPath = [...path, i];
    const li = tag("li", itemPath);
    if (list.notes && item.id) li.setAttribute("data-rte-note-id", item.id);
    if (item.bare === true && item.content.length === 0 && (item.children[0]?.type === "ul" || item.children[0]?.type === "ol")) li.style.listStyleType = "none";
    if (item.checked !== undefined) {
      // A task's checkbox: not text, so the mapping between page and model skips it (data-rte-check); it is a real checkbox to assistive technology.
      li.style.listStyleType = "none";
      li.setAttribute("data-rte-task", item.checked ? "done" : "open");
      const box = document.createElement("span");
      box.setAttribute("data-rte-check", "");
      box.setAttribute("role", "checkbox");
      box.setAttribute("aria-checked", String(item.checked));
      box.setAttribute("aria-label", say(options, "content.done"));
      box.textContent = item.checked ? "\u2611" : "\u2610";
      li.appendChild(box);
    }
    renderInline(li, item.content, options);
    item.children.forEach((child, k) => li.appendChild(renderBlock(child, [...itemPath, k], options)));
    el.appendChild(li);
  });
  return el;
}

function renderBlock(block: Block, path: readonly number[], options: RenderOptions, cache?: RenderCache, summary?: boolean): HTMLElement {
  switch (block.type) {
    case "p": case "h": {
      const el = tag(block.type === "p" ? (summary ? "summary" : "p") : `h${block.level}`, path);
      if (block.class) el.className = block.class;
      if (block.align) el.style.textAlign = block.align;
      if (block.dir) el.dir = block.dir;
      if (block.indent) el.style[block.dir === "rtl" ? "marginRight" : "marginLeft"] = `${block.indent * 2}em`;
      renderInline(el, block.content, options);
      return el;
    }
    case "pre": {
      const el = tag("pre", path);
      el.appendChild(document.createTextNode(block.text));
      if (block.text === "" || block.text.endsWith("\n")) el.appendChild(placeholder());
      return el;
    }
    case "ul": case "ol": return renderList(block, path, options);
    case "dl": {
      const el = document.createElement("dl");
      block.entries.forEach((entry, i) => {
        const row = tag(entry.kind === "term" ? "dt" : "dd", [...path, i]);
        renderInline(row, entry.content, options);
        el.appendChild(row);
      });
      return el;
    }
    case "quote": {
      // A collapsible section draws its first paragraph as its summary.
      const el = document.createElement(block.details ? "details" : "blockquote");
      if (block.details === "open") el.setAttribute("open", "");
      block.blocks.forEach((inner, n) => el.appendChild(renderBlock(inner, [...path, n], options, cache, !!block.details && n === 0)));
      return el;
    }
    case "table": {
      // An edit to a table changes one cell and the row and table around it; the rest keeps its elements, so the browser has no reason
      // to lay out the whole table again. The table's own element is found through a cell that did not change.
      const claimed = cache?.claimed;
      const where = path.join(",");
      let table: HTMLElement | undefined;
      for (const row of block.rows) {
        for (const cell of row) {
          const found = cache?.cells.get(cell)?.el.closest("table");
          if (found && onScreen(cache, found) && !claimed?.has(found) && !cache?.dirty.has(found)) { table = found; break; }
        }
        if (table) break;
      }
      table ??= document.createElement("table");
      claimed?.add(table);
      // Column widths: a colgroup in front of the body, present only when some column has a width.
      let group = table.querySelector(":scope > colgroup");
      if (block.widths) {
        if (!group) table.insertBefore((group = document.createElement("colgroup")), table.firstChild);
        // Only touched when a width changed: redrawing identical columns would make the browser lay the table out again.
        const drawn = [...group.children].map((c) => (c as HTMLElement).style.width);
        if (drawn.length !== block.widths.length || block.widths.some((w, i) => (w ?? "") !== drawn[i])) {
          group.replaceChildren(...block.widths.map((w) => {
            const col = document.createElement("col");
            if (w) col.style.width = w;
            return col;
          }));
        }
      } else group?.remove();
      // The table element may be the one drawn before, so what the table says of itself is set, or taken away, every time.
      let caption = table.querySelector(":scope > caption");
      if (block.caption) {
        if (!caption) (caption = document.createElement("caption")).setAttribute("data-rte-caption", "");
        caption.setAttribute("contenteditable", "false");
        if (caption.textContent !== block.caption) caption.textContent = block.caption;
        if (table.firstChild !== caption) table.prepend(caption);
      } else caption?.remove();
      // Written only when they differ, so typing in a cell does not make the browser restyle the table.
      const style = `${block.width ? `width: ${block.width};` : ""}${block.align ? `margin-left: auto;${block.align === "center" ? " margin-right: auto;" : ""}` : ""}`;
      for (const [name, value] of [["class", block.class ?? ""], ["style", style]] as const) {
        if ((table.getAttribute(name) ?? "") !== value) value ? table.setAttribute(name, value) : table.removeAttribute(name);
      }
      let body = table.querySelector(":scope > tbody") as HTMLElement | null;
      if (!body) table.appendChild((body = document.createElement("tbody")));
      const trs = block.rows.map((row, r) => {
        const rowKey = `${where},${r}|${options.loadRemoteImages}|${block.heights?.[r] ?? ""}`;
        const kept = cache?.rows.get(row);
        if (kept && kept.key === rowKey && onScreen(cache, kept.el) && !claimed?.has(kept.el) && !cache?.dirty.has(kept.el)) { claimed?.add(kept.el); return kept.el; }
        const tr = document.createElement("tr");
        const height = block.heights?.[r];
        if (height) tr.style.height = height;
        // The scope depends on the row's other cells, so it is part of what a kept cell must match.
        const scope = headerScope(row);
        const tds = row.map((cell, c) => {
          const key = `${where},${r},${c}|${options.loadRemoteImages}|${scope}`;
          const hit = cache?.cells.get(cell);
          if (hit && hit.key === key && onScreen(cache, hit.el) && !claimed?.has(hit.el) && !cache?.dirty.has(hit.el)) { claimed?.add(hit.el); return hit.el; }
          const td = document.createElement(cell.header ? "th" : "td");
          if (cell.header) td.setAttribute("scope", scope);
          if (cell.background) td.style.backgroundColor = cell.background;
          if (cell.valign) td.style.verticalAlign = cell.valign;
          if (cell.border !== undefined && !cell.borders) td.style.border = lineCss(cell.border);
          else if (cell.borders) for (const side of SIDES) if (cell.borders[side] !== undefined) td.style.setProperty(`border-${side}`, lineCss(cell.borders[side] as CellBorder | null));
          if (cell.colspan > 1) td.setAttribute("colspan", String(cell.colspan));
          if (cell.rowspan > 1) td.setAttribute("rowspan", String(cell.rowspan));
          cell.blocks.forEach((inner, n) => td.appendChild(renderBlock(inner, [...path, r, c, n], options, cache)));
          cache?.cells.set(cell, { el: td, key });
          claimed?.add(td);
          return td;
        });
        reconcile(tr, tds);
        cache?.rows.set(row, { el: tr, key: rowKey });
        claimed?.add(tr);
        return tr;
      });
      reconcile(body, trs);
      return table;
    }
    case "hr": {
      const hr = document.createElement("hr");
      hr.setAttribute("contenteditable", "false");
      return hr;
    }
    case "embed": {
      // A card, never the frame: nothing is asked of the provider until a person presses Load (the embeds plugin's view does the rest).
      const src = httpsAddress(block.src);
      const host = src ? new URL(src).hostname : "";
      const card = document.createElement("figure");
      card.className = "rte-embed";
      card.setAttribute("contenteditable", "false");
      card.setAttribute("role", "group");
      card.setAttribute("aria-label", say(options, "content.embed").replaceAll("{host}", host).replaceAll("{title}", block.title));
      card.setAttribute("data-rte-embed", src ?? "");
      card.style.cssText = `margin: 1em 0; padding: 1em; border: 1px solid; aspect-ratio: ${embedShape(block.ratio)}; box-sizing: border-box; display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 0.5em;`;
      const text = (value: string, bold?: boolean): HTMLElement => { const span = document.createElement(bold ? "strong" : "span"); span.textContent = value; return span; };
      const load = document.createElement("button");
      load.type = "button";
      load.setAttribute("data-rte-load", "");
      load.textContent = say(options, "content.load");
      card.append(text(block.title, true), text(host), load);
      if (block.caption) { const note = document.createElement("figcaption"); note.textContent = block.caption; card.appendChild(note); }
      return card;
    }
  }
}

/** Makes the children of `parent` be `wanted`, in order, touching only what differs. */
function reconcile(parent: Node, wanted: readonly Node[]): void {
  const keep = new Set<Node>(wanted);
  for (const node of [...parent.childNodes]) if (!keep.has(node)) parent.removeChild(node);
  let cursor: ChildNode | null = parent.firstChild;
  for (const el of wanted) {
    if (cursor === el) cursor = cursor.nextSibling;
    else parent.insertBefore(el, cursor);
  }
}

/** Remembers the drawn element of each top-level block, so an unchanged block is not drawn again. */
export interface RenderCache {
  readonly drawn: WeakMap<Block, HTMLElement>;
  /** Top-level elements something other than the editor changed (an extension, an input method). They are drawn again. */
  readonly dirty: Set<Node>;
  /** The drawn element of each table cell, with the place it was drawn for. */
  readonly cells: WeakMap<TableCell, { readonly el: HTMLElement; readonly key: string }>;
  /** The drawn element of each table row. */
  readonly rows: WeakMap<readonly TableCell[], { readonly el: HTMLElement; readonly key: string }>;
  /** The block each top-level element was last drawn for: a table's element is changed in place for the table's next version. */
  readonly shows: WeakMap<Node, Block>;
  /** Where the last drawing went. */
  root?: Node;
  /** Table elements already used in the drawing in progress, so one element is never put in two places. */
  readonly claimed: Set<Node>;
  /** What the last drawing was: the document's blocks and the top-level elements drawn for them, in order, and how they were drawn (the remote images setting, and whether the document is long). */
  last?: { readonly blocks: readonly Block[]; readonly els: HTMLElement[]; readonly key: string };
  /** Something other than the editor changed the root's own children since the last drawing: the whole root is looked at again. */
  stale?: boolean;
}
export const createRenderCache = (): RenderCache => ({ drawn: new WeakMap(), dirty: new Set(), cells: new WeakMap(), rows: new WeakMap(), shows: new WeakMap(), claimed: new Set() });

/**
 * Whether an element is part of what is drawn now. Only such an element is kept: one that has been taken out may since have had its
 * rows, cells or a table moved into a newer element, and so no longer shows what it was drawn for (undo asks for it again).
 */
const onScreen = (cache: RenderCache | undefined, el: Node): boolean => !!cache?.root?.contains(el);

/** The cache of each root that was drawn into, for the functions that look for a block's element (created when the first drawing is made). */
let caches: WeakMap<Node, RenderCache> | undefined;

/** The first or last block of the root, through its groups. */
const edge = (root: HTMLElement, first: boolean): Element | null => {
  const top = first ? root.firstElementChild : root.lastElementChild;
  return isGroup(top) ? (first ? top.firstElementChild : top.lastElementChild) : top;
};

/** Whether the root still starts and ends with the elements that were drawn first and last (counting its children would walk them all). */
const intact = (root: HTMLElement, els: readonly HTMLElement[]): boolean => edge(root, true) === (els[0] ?? null) && edge(root, false) === (els[els.length - 1] ?? null);

/** Whether a block's element is in the root, directly or in one of its groups. */
const placed = (root: HTMLElement, el: Node): boolean => el.parentNode === root || (isGroup(el.parentNode) && el.parentNode.parentNode === root);

/** The top-level elements as they are on the page now, through the groups. */
const blocksOf = (root: HTMLElement): HTMLElement[] => [...root.children].flatMap((child) => (isGroup(child) ? [...child.children] : [child])) as HTMLElement[];

/** The top-level elements of `root` as the last drawing left them, when nothing else has changed the root since. */
const drawnList = (root: HTMLElement): HTMLElement[] | undefined => {
  const cache = caches?.get(root);
  const els = cache?.last?.els;
  return els && !cache?.stale && intact(root, els) ? els : undefined;
};

/** The element of the top-level block at `index`. */
const blockElement = (root: HTMLElement, index: number): Element | undefined => {
  const el = drawnList(root)?.[index];
  return el && placed(root, el) ? el : blocksOf(root)[index];
};

/** The index of a top-level element among the root's children. */
const blockIndex = (root: HTMLElement, el: Element): number => {
  const at = drawnList(root)?.indexOf(el as HTMLElement) ?? -1;
  if (at >= 0) return at;
  return blocksOf(root).indexOf(el as HTMLElement);
};

/** An edit that changes more blocks than this is drawn as a whole. */
const WINDOW = 5000;

/**
 * Draws the document into `root`. Blocks that are the same objects as last time, and are untouched, are kept as
 * they are; only changed, new or disturbed blocks are drawn. Edits keep untouched blocks as the same objects, so
 * the cost of an edit is the blocks it changed, wherever they sit and however many blocks follow them: the blocks
 * that are the same objects at the start and at the end of the list are passed over without a look, and only the
 * stretch between is drawn and put in place.
 */
export function renderDoc(doc: Doc, root: HTMLElement, options: RenderOptions = { loadRemoteImages: false }, cache: RenderCache = createRenderCache()): void {
  cache.claimed.clear();
  cache.root = root;
  const remote = String(options.loadRemoteImages);
  const blocks = doc.blocks;
  const last = cache.last;
  let lo = 0, hi = blocks.length, oldHi = 0;
  // The stretch that changed, when what was drawn is what the last drawing left; otherwise the whole document.
  const grouped = blocks.length > LARGE_DOCUMENT;
  const key = `${remote}${grouped}`;
  const windowed = !!last && last.key === key && !cache.stale && cache.dirty.size === 0 && intact(root, last.els);
  if (windowed) {
    const old = last.blocks;
    while (lo < old.length && lo < blocks.length && old[lo] === blocks[lo]) lo++;
    oldHi = old.length;
    while (oldHi > lo && hi > lo && old[oldHi - 1] === blocks[hi - 1]) { oldHi--; hi--; }
  }
  const small = windowed && hi - lo <= WINDOW;
  const oldEls = small ? (last as NonNullable<typeof last>).els : [...root.children] as HTMLElement[];
  if (!small) { lo = 0; hi = blocks.length; oldHi = oldEls.length; }
  const wanted: HTMLElement[] = [];
  for (let b = lo; b < hi; b++) {
    const block = blocks[b] as Block;
    const hit = cache.drawn.get(block);
    if (hit && placed(root, hit) && cache.shows.get(hit) === block && !cache.dirty.has(hit) && hit.getAttribute("data-rte-remote") === remote) { wanted.push(hit); continue; }
    let el = renderBlock(block, [b], options, cache);
    el.setAttribute("data-rte-remote", remote);
    // An edit that changes a few blocks draws each into the element of the block it replaces (one drawn by the editor, of the same kind,
    // whose block is not in the document now): the new attributes and children are moved into it. The browser then lays out that block,
    // not every block after a new element. A load or a paste, which changes many, draws new elements.
    const old = hi - lo <= IN_PLACE && b < oldHi ? oldEls[b] : undefined;
    const was = old && cache.shows.get(old);
    if (old && old !== el && was && block.type !== "table" && old.tagName === el.tagName && !cache.claimed.has(old) && !cache.dirty.has(old) && !blocks.includes(was) && !wanted.includes(old)) {
      for (const name of old.getAttributeNames()) if (!el.hasAttribute(name)) old.removeAttribute(name);
      for (const { name, value } of el.attributes) if (old.getAttribute(name) !== value) old.setAttribute(name, value);
      old.replaceChildren(...el.childNodes);
      el = old;
    }
    cache.claimed.add(el);
    cache.drawn.set(block, el);
    cache.shows.set(el, block);
    wanted.push(el);
  }
  cache.dirty.clear();
  cache.claimed.clear();
  cache.stale = false;
  let numbered = true;
  if (small) {
    // Only the stretch between: take away what is no longer wanted, then put each wanted element after the one before it (in its group, if
    // there are groups), moving only what is not there already. A group that was left empty goes, and one that grew too large is split.
    const keep = new Set<Node>(wanted);
    const touched = new Set<Node>();
    for (let i = lo; i < oldHi; i++) {
      const gone = oldEls[i] as HTMLElement;
      if (keep.has(gone)) continue;
      touched.add(gone.parentNode as Node);
      gone.remove();
    }
    let before: Node | undefined = lo > 0 ? oldEls[lo - 1] : undefined;
    if (grouped && wanted.length > 2 * GROUP) {
      // A long stretch (a paste, a load) goes into groups of its own after the group it starts in, which keeps what was after it there.
      const home = (before ? before.parentNode : root.firstChild) as HTMLElement;
      const rest = [...home.childNodes].slice(before ? [...home.childNodes].indexOf(before as ChildNode) + 1 : 0).filter((node) => !keep.has(node));
      let at = home;
      for (let i = 0; i < wanted.length; i += GROUP) {
        const group = newGroup();
        group.append(...wanted.slice(i, i + GROUP));
        at.after(group);
        at = group;
      }
      if (rest.length > 0) {
        const group = newGroup();
        group.append(...rest);
        at.after(group);
      }
      touched.add(home);
    } else for (const el of wanted) {
      const into = (before ? before.parentNode : grouped ? root.firstChild : root) as Node;
      const next = before ? before.nextSibling : into.firstChild;
      if (next !== el) into.insertBefore(el, next);
      touched.add(into);
      before = el;
    }
    if (grouped) for (const group of touched) {
      if (!group.firstChild) (group as HTMLElement).remove();
      if (group.childNodes.length > 2 * GROUP) for (let g = group as HTMLElement; g.childNodes.length > GROUP; g = g.nextSibling as HTMLElement) {
        const rest = newGroup();
        rest.append(...[...g.childNodes].slice(GROUP));
        g.after(rest);
      }
    }
    // Numbers only move when a reference came or went.
    const was = (last as NonNullable<typeof last>).blocks;
    numbered = blocks.slice(lo, hi).some((block) => idsOf(block).length > 0) || was.slice(lo, oldHi).some((block) => idsOf(block).length > 0);
    oldEls.splice(lo, oldHi - lo, ...wanted);
    cache.last = { blocks, els: oldEls, key };
  } else {
    // Bring the root's children into line with `wanted`, moving as little as possible: first drop what is no longer
    // wanted, then walk both lists together, inserting only what is new or has moved. In groups, each group is made to hold its share.
    if (grouped) {
      const groups = [...root.children].filter(isGroup);
      const shares: HTMLElement[] = [];
      for (let i = 0; i * GROUP < wanted.length; i++) {
        const group = groups[i] ?? newGroup();
        reconcile(group, wanted.slice(i * GROUP, (i + 1) * GROUP));
        shares.push(group);
      }
      reconcile(root, shares);
    } else reconcile(root, wanted);
    cache.last = { blocks, els: wanted, key };
  }
  (caches ??= new WeakMap()).set(root, cache);
  // A reference shows its place among the references, which an edit far above it can change, so every one is numbered again.
  if (numbered) root.querySelectorAll("sup[data-rte-note]").forEach((mark, i) => {
    const n = String(i + 1);
    if (mark.textContent !== n) { mark.textContent = n; mark.setAttribute("aria-label", say(options, "content.footnote").replaceAll("{n}", n)); }
  });
}

// ---- selection mapping ------------------------------------------------------------------------------------

/** The text and atoms (line breaks, images) that belong to a container itself, in order. Nested blocks are skipped. */
function* inlineItems(container: Element): Generator<Node> {
  const stack: Node[][] = [[...container.childNodes].reverse()];
  while (stack.length > 0) {
    const level = stack[stack.length - 1] as Node[];
    const node = level.pop();
    if (!node) {
      stack.pop();
      continue;
    }
    if (node.nodeType === Node.TEXT_NODE) yield node;
    else if (node instanceof Element) {
      if (node.hasAttribute("data-rte-ph") || node.hasAttribute("data-rte-check") || node.hasAttribute("data-rte-caption") || BLOCK_TAGS.has(node.tagName)) continue;
      if (node.tagName === "BR" || node.tagName === "IMG" || node.hasAttribute("data-rte-note")) yield node;
      else stack.push([...node.childNodes].reverse());
    }
  }
}

const sizeOf = (node: Node): number => (node.nodeType === Node.TEXT_NODE ? (node.nodeValue ?? "").length : 1);

const containerOf = (root: HTMLElement, node: Node): HTMLElement | null => {
  const element = node instanceof Element ? node : node.parentElement;
  const found = element?.closest("[data-rte]") ?? null;
  return found && root.contains(found) ? (found as HTMLElement) : null;
};

const parsePath = (key: string): Path => (key === "" ? [] : key.split(".").map(Number));

/** The top-level block that holds `node`: the child of the root or of one of its groups. Null if there is none (the node is the root, or outside it). */
export function blockOf(root: HTMLElement, node: Node): Node | null {
  let el: Node | null = node;
  while (el && el.parentNode !== root && !isGroup(el.parentNode)) el = el.parentNode;
  return el;
}

/** The top-level element that holds `node`, and its index among the root's blocks. */
function topLevel(root: HTMLElement, node: Node): { el: HTMLElement; index: number } | null {
  const el = blockOf(root, node);
  if (!(el instanceof HTMLElement)) return null;
  return { el, index: blockIndex(root, el) };
}

/** The container element at a path, found by following the path from its top-level block. */
export function containerAt(root: HTMLElement, path: Path): HTMLElement | null {
  const top = blockElement(root, path[0] as number);
  if (!(top instanceof HTMLElement)) return null;
  const relative = pathKey(path.slice(1));
  if (relative === "") return top.hasAttribute("data-rte") ? top : null;
  return top.querySelector<HTMLElement>(`[data-rte="${relative}"]`);
}

/** The position in the document for a place in the page, a node and an offset, or null when the place is not in a text container. */
export function posFromDom(root: HTMLElement, node: Node, offset: number): Pos | null {
  const container = containerOf(root, node);
  const top = container ? topLevel(root, container) : null;
  if (!container || !top) return null;
  const pathOf = (): Path => [top.index, ...parsePath(container.getAttribute("data-rte") as string)];
  // A caret that lands on a task's checkbox is at the start of the item's text.
  const box = (node instanceof Element ? node : node.parentElement)?.closest("[data-rte-check]");
  if (box && container.contains(box)) return { path: pathOf(), offset: 0 };
  let count = 0;
  const isElement = node.nodeType !== Node.TEXT_NODE;
  const boundary = isElement ? node.childNodes[offset] : undefined;
  for (const item of inlineItems(container)) {
    if (!isElement) {
      if (item === node) return { path: pathOf(), offset: count + offset };
    } else if (boundary) {
      // Items before the boundary child count; the boundary child and everything after it do not.
      if (boundary === item || boundary.contains(item) || !(boundary.compareDocumentPosition(item) & Node.DOCUMENT_POSITION_PRECEDING)) break;
    } else if (!(node.contains(item) || node.compareDocumentPosition(item) & Node.DOCUMENT_POSITION_PRECEDING)) break;
    count += sizeOf(item);
  }
  return { path: pathOf(), offset: count };
}

/** The place in the page, a node and an offset, for a position in the document, or null when the position is not drawn. */
export function domFromPos(root: HTMLElement, pos: Pos): { node: Node; offset: number } | null {
  const container = containerAt(root, pos.path);
  if (!container) return null;
  let count = 0;
  for (const item of inlineItems(container)) {
    const size = sizeOf(item);
    if (item.nodeType === Node.TEXT_NODE) {
      if (pos.offset <= count + size) return { node: item, offset: pos.offset - count };
    } else if (pos.offset <= count) {
      return { node: item.parentNode as Node, offset: [...(item.parentNode as Node).childNodes].indexOf(item as ChildNode) };
    }
    count += size;
  }
  // At the end of the text: before any nested block, so the caret stays on this container's last line.
  const firstBlock = [...container.childNodes].findIndex((child) => child instanceof Element && BLOCK_TAGS.has(child.tagName));
  const placeholderAt = [...container.childNodes].findIndex((child) => child instanceof Element && child.hasAttribute("data-rte-ph"));
  const index = placeholderAt !== -1 ? placeholderAt : firstBlock !== -1 ? firstBlock : container.childNodes.length;
  return { node: container, offset: index };
}

/** Number of characters the container holds, as the view sees it. Used to check the view against the model. */
export function measureContainer(container: Element): number {
  let n = 0;
  for (const item of inlineItems(container)) n += sizeOf(item);
  return n;
}

