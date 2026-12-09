// Collapsible sections as a plugin: make one round the selected blocks and take it away again, open and close it, Enter and Backspace
// in its summary, and a repair that keeps a summary first in every section. The core reads, draws and writes sections without it (a
// section is a quote with `details`); this adds the editing. It uses only what any plugin gets from the host.
import type { Block, Doc, Inline, Quote } from "../model.ts";
import type { Ops } from "../ops.ts";
import type { EditResult, Path, Pos, Selection } from "../path.ts";
import type { Plugin } from "../plugin.ts";

/** The id of the collapsible sections plugin. */
export const DETAILS_ID = "rathkit.details";

/** A collapsible section: a quote with `details`. */
type Section = Quote & { readonly details: "open" | "closed" };
const isSection = (block: Block | undefined): block is Section => block?.type === "quote" && block.details !== undefined;

/** The innermost section a position is in: its path, the section, and which of its blocks holds the position (0 is the summary). */
export function sectionAt(ops: Ops, doc: Doc, path: Path): { readonly path: Path; readonly section: Section; readonly index: number } | undefined {
  for (let k = path.length - 1; k >= 1; k--) {
    const block = ops.getBlock(doc, path.slice(0, k));
    if (isSection(block)) return { path: path.slice(0, k), section: block, index: path[k] as number };
  }
  return undefined;
}

/** Whether a position is in the summary of a section (the summary itself, not a block nested deeper). */
const inSummary = (ops: Ops, doc: Doc, path: Path): ReturnType<typeof sectionAt> => {
  const at = sectionAt(ops, doc, path);
  return at && at.index === 0 && path.length === at.path.length + 1 ? at : undefined;
};

/** Changes the section at `path` (the blocks round it are rebuilt, the rest of the document is shared). */
const withSection = (ops: Ops, doc: Doc, path: Path, fn: (section: Section, blocks: readonly Block[], at: number) => readonly Block[]): Doc =>
  ops.mapBlockList(doc, path, (blocks, at) => { const s = blocks[at]; return isSection(s) ? fn(s, blocks, at) : blocks; });

/** Opens or closes the section at `path`; `open` undefined switches it. */
export function setSectionOpen(ops: Ops, doc: Doc, path: Path, open?: boolean): Doc {
  return withSection(ops, doc, path, (s, blocks, at) => blocks.map((b, i) => (i === at ? { ...s, details: (open ?? s.details !== "open") ? "open" : "closed" } : b)));
}

/** Takes the section at `path` away, leaving its summary as a paragraph followed by its content. The selection stays on the same text. */
export function unwrapSection(ops: Ops, doc: Doc, sel: Selection, path: Path): EditResult {
  const at = path[path.length - 1] as number;
  const parent = path.slice(0, -1);
  const count = (ops.getBlock(doc, path) as Quote).blocks.length;
  const move = (pos: Pos): Pos => {
    const p = pos.path;
    const index = p[parent.length] as number;
    // Only places beside the section, or in it, move.
    if (p.length <= parent.length || !parent.every((n, i) => p[i] === n) || index < at) return pos;
    // After it: along by the blocks it turns into. In it: up a level.
    const moved = index > at ? [index + count - 1, ...p.slice(path.length)] : [at + (p[path.length] as number), ...p.slice(path.length + 1)];
    return { path: [...parent, ...moved], offset: pos.offset };
  };
  const next = withSection(ops, doc, path, (s, blocks, i) => [...blocks.slice(0, i), ...s.blocks, ...blocks.slice(i + 1)]);
  return { doc: ops.fixup(next), selection: { anchor: move(sel.anchor), focus: move(sel.focus) } };
}

/** Puts the selected blocks in a new open section with an empty summary, and the caret in the summary. */
export function wrapInSection(ops: Ops, doc: Doc, sel: Selection): EditResult {
  const wrapped = ops.toggleQuote(doc, sel);
  // The new quote is the one on the way to the caret whose first block is what stood in its place before. There is none when the
  // command could not wrap: nothing to wrap, or blocks already in a quote, which `toggleQuote` takes out of it instead.
  const after = wrapped.selection.focus.path;
  const path = after.map((_, k) => after.slice(0, k + 1)).find((p) => {
    const made = ops.getBlock(wrapped.doc, p);
    return made?.type === "quote" && made.details === undefined && made.blocks[0] === ops.getBlock(doc, p);
  });
  if (!path) return { doc, selection: sel };
  const next = ops.mapBlockList(wrapped.doc, path, (blocks, at) => blocks.map((b, i) => (i === at && b.type === "quote" ? { ...b, details: "open" as const, blocks: [{ type: "p" as const, content: [] }, ...b.blocks] } : b)));
  return { doc: next, selection: ops.caret({ path: [...path, 0], offset: 0 }) };
}

/** Code as inline text: its line ends become line breaks. */
const codeLines = (text: string): Inline[] => text.split("\n").flatMap((line, i): Inline[] => [...(i > 0 ? [{ type: "br" as const }] : []), ...(line === "" ? [] : [{ type: "text" as const, text: line, marks: [] }])]);

/** The repair: a section whose first block is not a paragraph gets an empty summary in front, and the selection moves with its blocks. */
export function createSummaryRepair(ops: Ops): (doc: Doc, sel: Selection) => EditResult {
  const good = new WeakSet<Block>();
  return (doc, sel) => {
    const fixed: Path[] = [];
    const fix = (block: Block, path: Path): Block => {
      if (good.has(block)) return block;
      let out: Block = block;
      if (block.type === "quote") {
        const inner = block.blocks.map((b, n) => fix(b, [...path, n]));
        const changed = inner.some((b, n) => b !== block.blocks[n]);
        const head = inner[0];
        // A summary turned into a heading or code (a block command, a typed shortcut) stays the summary, as a paragraph of the same text.
        if (block.details && (head?.type === "h" || head?.type === "pre")) {
          out = { ...block, blocks: [{ type: "p", content: head.type === "h" ? head.content : codeLines(head.text) }, ...inner.slice(1)] };
        } else if (block.details && head?.type !== "p") { fixed.push(path); out = { ...block, blocks: [{ type: "p", content: [] }, ...inner] }; }
        else if (changed) out = { ...block, blocks: inner };
      } else if (block.type === "ul" || block.type === "ol") {
        const items = block.items.map((item, i) => {
          const children = item.children.map((c, k) => fix(c, [...path, i, k]));
          return children.some((c, k) => c !== item.children[k]) ? { ...item, children: ops.asChildren(children) } : item;
        });
        if (items.some((item, i) => item !== block.items[i])) out = { ...block, items };
      } else if (block.type === "table") {
        const rows = block.rows.map((row, r) => row.map((cell, c) => {
          const blocks = cell.blocks.map((b, n) => fix(b, [...path, r, c, n]));
          return blocks.some((b, n) => b !== cell.blocks[n]) ? { ...cell, blocks } : cell;
        }));
        if (rows.some((row, r) => row.some((cell, c) => cell !== block.rows[r]?.[c]))) out = { ...block, rows };
      }
      good.add(out);
      return out;
    };
    const blocks = doc.blocks.map((b, n) => fix(b, [n]));
    if (blocks.every((b, n) => b === doc.blocks[n])) return { doc, selection: sel };
    const move = (pos: Pos): Pos => {
      let p = pos.path;
      for (const f of fixed) if (p.length > f.length && f.every((n, i) => p[i] === n)) p = [...p.slice(0, f.length), (p[f.length] as number) + 1, ...p.slice(f.length + 1)];
      return { path: p, offset: pos.offset };
    };
    return { doc: { ...doc, blocks }, selection: { anchor: move(sel.anchor), focus: move(sel.focus) } };
  };
}

export function detailsEngine(): Plugin {
  return {
    id: DETAILS_ID,
    api: "1",
    setup(host) {
      const { ops } = host;
      host.command({
        name: "block.details", label: "Collapsible section",
        run: (ctx) => ctx.apply("block.details", (doc, sel) => {
          const at = sectionAt(ops, doc, sel.focus.path);
          return at ? unwrapSection(ops, doc, sel, at.path) : wrapInSection(ops, doc, sel);
        }),
        state: (s) => ({ active: sectionAt(ops, s.doc, s.selection.focus.path) !== undefined }),
      });
      // `{ path, open }`: the section at `path` (default: the one the caret is in), opened (true), closed (false) or switched (absent).
      host.command<{ readonly path?: Path; readonly open?: boolean } | undefined, boolean>({
        name: "details.toggle", label: "Open or close section",
        run: (ctx, arg) => ctx.apply("details.toggle", (doc, sel) => {
          const path = arg?.path ?? sectionAt(ops, doc, sel.focus.path)?.path;
          const section = path && ops.getBlock(doc, path);
          if (!path || !isSection(section) || (section.details === "open") === arg?.open) return { doc, selection: sel };
          const next = setSectionOpen(ops, doc, path, arg?.open);
          // Closing the section the caret is in moves the caret to its summary, which stays on the page.
          const at = sectionAt(ops, next, sel.focus.path);
          const hidden = (ops.getBlock(next, path) as Section).details === "closed" && sel.focus.path.length > path.length && path.every((n, i) => sel.focus.path[i] === n) && !(at?.index === 0 && ops.pathKey(at.path) === ops.pathKey(path));
          return { doc: next, selection: hidden ? ops.caret({ path: [...path, 0], offset: 0 }) : sel };
        }),
        state: (s) => {
          const at = sectionAt(ops, s.doc, s.selection.focus.path);
          return { enabled: at !== undefined, active: at?.section.details === "open", value: at?.section.details === "open" };
        },
      });
      // Enter in the summary of a closed section opens it, and the new line is the first of its content. In an open one Enter is as anywhere.
      host.command({
        name: "details.enter", label: "New line in a section",
        run: (ctx) => ctx.apply("details.enter", (doc, sel) => {
          const at = inSummary(ops, doc, sel.focus.path);
          if (!at || at.section.details === "open" || !ops.isCollapsed(sel)) return { doc, selection: sel };
          return ops.splitBlock(setSectionOpen(ops, doc, at.path, true), sel);
        }),
      });
      // Backspace at the start of a summary takes the section away; its summary becomes a paragraph.
      host.command({
        name: "details.backspace", label: "Remove section",
        run: (ctx) => ctx.apply("details.backspace", (doc, sel) => {
          const at = inSummary(ops, doc, sel.focus.path);
          return at && ops.isCollapsed(sel) && sel.focus.offset === 0 ? unwrapSection(ops, doc, sel, at.path) : { doc, selection: sel };
        }),
      });
      host.keybinding({ key: "Alt-Enter", command: "details.toggle" });
      host.keybinding({ key: "Enter", command: "details.enter", stack: true });
      host.keybinding({ key: "Backspace", command: "details.backspace", stack: true });
      host.normalize(createSummaryRepair(ops));
      host.ui("toolbar.main", { kind: "toggle", id: "details", command: "block.details", icon: "chevron-down", group: "block", order: 4 });
    },
  };
}
