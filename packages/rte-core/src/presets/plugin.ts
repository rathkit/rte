// Named block styles: a host-defined list of class names, each with a label and the kinds of block it may go on. A block carries at most
// one, written as `class="name"`. The importer keeps a class only when the list allows it for that block (loading and pasting alike), a
// repair drops one an edit has left on a block it does not fit, and a menu sets them. Never any CSS: what a class looks like is the host's.
// It uses only what any plugin gets from the host.
import type { CommandDef } from "../commands.ts";
import type { Block, Doc, List, ListItem, TableCell } from "../model.ts";
import type { Path, Selection } from "../path.ts";
import type { Ops } from "../ops.ts";
import type { Plugin } from "../plugin.ts";
import type { UiItem } from "../ui.ts";

/** One named style. */
export interface BlockStyle {
  /** The class name written on the block: a letter, then up to 63 letters, digits, `-` or `_`. */
  readonly name: string;
  /** What the menu shows. */
  readonly label: string;
  /** The tags it may go on: `p`, `h1` to `h6` (`h` for every heading), `ul`, `ol`, `table`. Default: `p`. */
  readonly blocks?: readonly string[];
}

/** The options of `presets()`: the host's list of styles. */
export interface PresetsOptions {
  /** The styles, in menu order. A style with a name that is not a plain class name, or a name used twice, is left out with a warning. */
  readonly styles: readonly BlockStyle[];
}

/** What a style name may be. */
export const STYLE_NAME = /^[A-Za-z][\w-]{0,63}$/;

/** The tag a block is written with, as the style list names it. */
export const blockTag = (block: Block): string => (block.type === "h" ? `h${block.level}` : block.type);

type Styled = Block & { readonly class?: string };

/** The innermost block around a container that `fits` accepts, with its path. */
function around(ops: Ops, doc: Doc, path: Path, fits: (block: Block) => boolean): { path: Path; block: Block } | undefined {
  for (let n = path.length; n > 0; n--) {
    const block = ops.getBlock(doc, path.slice(0, n));
    if (block && fits(block)) return { path: path.slice(0, n), block };
  }
  return undefined;
}

const replace = (ops: Ops, doc: Doc, path: Path, block: Block): Doc => ops.mapBlockList(doc, path, (blocks, i) => [...blocks.slice(0, i), block, ...blocks.slice(i + 1)]);

const withClass = (block: Block, name: string): Block => {
  const { class: _old, ...rest } = block as Styled;
  return (name ? { ...rest, class: name } : rest) as Block;
};

/** The presets plugin: the `style.block` command, a Styles menu, and the importer told which classes to keep. See docs/PRESETS.md. */
export function presets(options: PresetsOptions): Plugin {
  return {
    id: "rathkit.presets",
    api: "1",
    setup(host) {
      const { ops } = host;
      const styles = new Map<string, ReadonlySet<string>>();
      for (const style of options.styles ?? []) {
        if (typeof style?.name !== "string" || !STYLE_NAME.test(style.name) || styles.has(style.name)) {
          host.editor.warn(`presets: the style ${JSON.stringify(style?.name)} is not a plain class name, or is listed twice; it is left out.`);
          continue;
        }
        styles.set(style.name, new Set(style.blocks ?? ["p"]));
      }
      const allows = (tag: string, name: string): boolean => {
        const tags = styles.get(name);
        return !!tags && (tags.has(tag) || (/^h[1-6]$/.test(tag) && tags.has("h")));
      };
      const styleable = (block: Block): boolean => [...styles.keys()].some((name) => allows(blockTag(block), name));
      host.importOptions({ blockClass: allows });

      /** The blocks a style would go on: for each selected container, the innermost block around it that the style fits. */
      const targets = (doc: Doc, sel: Selection, fits: (block: Block) => boolean): { path: Path; block: Block }[] => {
        const seen = new Set<string>();
        const out: { path: Path; block: Block }[] = [];
        for (const path of ops.selectedContainers(doc, sel)) {
          const found = around(ops, doc, path, fits);
          if (found && !seen.has(ops.pathKey(found.path))) { seen.add(ops.pathKey(found.path)); out.push(found); }
        }
        return out;
      };

      host.command({
        name: "style.block", label: "Block style",
        run: (ctx, name: string | undefined) => {
          const wanted = typeof name === "string" ? name : "";
          if (wanted !== "" && !styles.has(wanted)) return false;
          return ctx.apply("style", (doc, sel) => {
            const found = targets(doc, sel, wanted === "" ? (b) => !!(b as Styled).class : (b) => allows(blockTag(b), wanted));
            // Choosing the style every target already has takes it away.
            const off = wanted !== "" && found.length > 0 && found.every((t) => (t.block as Styled).class === wanted);
            let next = doc;
            for (const t of found) next = replace(ops, next, t.path, withClass(t.block, off ? "" : wanted));
            return { doc: next, selection: sel };
          });
        },
        state: (s) => {
          const here = around(ops, s.doc, s.selection.focus.path, styleable);
          return { enabled: here !== undefined, value: here ? ((here.block as Styled).class ?? "") : "" };
        },
      } as CommandDef<string | undefined, string>);

      // A block keeps a class only while the list allows it for that kind of block (a paragraph made a heading, say). Blocks already
      // looked at are remembered, and the model never changes a block in place, so an edit costs the blocks it made.
      const clean = new WeakSet<object>();
      const fixBlocks = (blocks: readonly Block[]): readonly Block[] => {
        let changed = false;
        const out = blocks.map((block) => {
          const next = fixBlock(block);
          if (next !== block) changed = true;
          return next;
        });
        return changed ? out : blocks;
      };
      const fixItem = (item: ListItem): ListItem => {
        const children = fixBlocks(item.children);
        return children === item.children ? item : { ...item, children: children as ListItem["children"] };
      };
      const fixBlock = (block: Block): Block => {
        if (clean.has(block)) return block;
        let next: Block = block;
        const name = (block as Styled).class;
        if (name !== undefined && !allows(blockTag(block), name)) next = withClass(block, "");
        if (next.type === "quote") {
          const inner = fixBlocks(next.blocks);
          if (inner !== next.blocks) next = { ...next, blocks: inner };
        } else if (next.type === "ul" || next.type === "ol") {
          const items = next.items.map(fixItem);
          if (items.some((item, i) => item !== (next as List).items[i])) next = { ...next, items };
        } else if (next.type === "table") {
          const rows = next.rows.map((row) => row.map((cell): TableCell => { const inner = fixBlocks(cell.blocks); return inner === cell.blocks ? cell : { ...cell, blocks: inner }; }));
          if (rows.some((row, r) => row.some((cell, c) => cell !== (next as Extract<Block, { type: "table" }>).rows[r]?.[c]))) next = { ...next, rows };
        }
        clean.add(next);
        return next;
      };
      host.normalize((doc, selection) => {
        const blocks = fixBlocks(doc.blocks);
        return { doc: blocks === doc.blocks ? doc : { ...doc, blocks }, selection };
      });

      if (styles.size > 0) {
        host.ui("toolbar.main", {
          kind: "menu", id: "block-style", label: "Styles", group: "block", order: 9,
          items: [
            ...options.styles.filter((s) => styles.has(s.name)).map((s): UiItem => ({ kind: "toggle", id: `block-style-${s.name}`, command: "style.block", arg: s.name, label: s.label })),
            { kind: "separator", id: "block-style-sep" },
            { kind: "button", id: "block-style-none", command: "style.block", arg: "", label: "No style" },
          ],
        });
      }
    },
  };
}
