// Linking as a plugin: anchors on paragraphs and headings, heading ids that stay put, the list of places a link can lead to (which the
// link dialog offers), opening a link, and a web address pasted over selected text making a link of it. It uses only what any plugin gets.
import type { Block, Doc, Heading, Inline, Mark, Paragraph } from "../model.ts";
import type { Plugin, PluginHost } from "../plugin.ts";
import type { FieldChoice } from "../ui.ts";
import { anchorTargets, eachTextBlock } from "./anchors.ts";

/** Options for `linking`. */
export interface LinkingOptions {
  /**
   * Give every heading an id from its words, so each can be linked to from outside the document. A heading gets it once the caret has
   * left it, and keeps it when its words change later. Default off: a heading gets an id only when a link in the document points to it.
   */
  readonly headingIds?: boolean;
  /** Opens an address that is not a place in the document. Default: a new tab, with no access back to this page. */
  readonly openLink?: (href: string) => void;
  /** A web or mail address pasted over selected text links that text instead of replacing it. Default on. */
  readonly pasteLinks?: boolean;
}

type TextBlock = Paragraph | Heading;
const withId = (block: TextBlock, id: string): TextBlock => {
  const { id: _old, ...rest } = block;
  return id ? { ...rest, id } : rest;
};

/** The document with `fn` applied to each paragraph and heading; blocks that come back the same are kept, so nothing else is copied. */
function mapTextBlocks(doc: Doc, fn: (block: TextBlock, top: number) => TextBlock): Doc {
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

/** What a top-level block holds that the repairs care about. Worked out once per block: blocks are never changed in place. */
interface Info { readonly ids: readonly string[]; readonly hashes: readonly string[]; readonly bare: boolean }
const infos = new WeakMap<Block, Info>();
function infoOf(block: Block): Info {
  let info = infos.get(block);
  if (info) return info;
  const ids: string[] = [];
  let bare = false;
  eachTextBlock([block], (b) => { if (b.id) ids.push(b.id); else if (b.type === "h") bare = true; });
  const hashes: string[] = [];
  const scan = (content: readonly Inline[]): void => {
    for (const n of content) if (n.type === "text") for (const m of n.marks) if (m.type === "link" && m.href.startsWith("#")) hashes.push(m.href.slice(1));
  };
  const walk = (b: Block): void => {
    if (b.type === "p" || b.type === "h") scan(b.content);
    else if (b.type === "quote") b.blocks.forEach(walk);
    else if (b.type === "ul" || b.type === "ol") for (const item of b.items) { scan(item.content); item.children.forEach(walk); }
    else if (b.type === "dl") for (const e of b.entries) scan(e.content);
    else if (b.type === "table") for (const row of b.rows) for (const cell of row) cell.blocks.forEach(walk);
  };
  walk(block);
  infos.set(block, (info = { ids, hashes, bare }));
  return info;
}

/** Problems with an anchor's name, for the anchor dialog: the words in English, by message id. */
const PROBLEMS = {
  "item.anchor.invalid": "A name starts with a letter and has only letters, digits, - and _.",
  "item.anchor.taken": "Another place in this document already has this name.",
} as const;

/**
 * The linking plugin: `anchor.set` and its dialog, `anchor.targets` (the places a link can lead to, which the link dialog lists),
 * `link.open` and its button with Ctrl or Cmd+click, the repairs that keep ids single and store a heading's id once a link points to
 * it, and a web or mail address pasted over selected text linking it. See docs/LINKS.md.
 */
export function linking(options: LinkingOptions = {}): Plugin {
  return {
    id: "rathkit.linking",
    api: "1",
    setup(host: PluginHost) {
      const { ops, editor } = host;
      /** The paragraph or heading the caret is in, with its path. */
      const textBlockAt = (doc: Doc, path: readonly number[]): TextBlock | undefined => {
        const kind = ops.kindAt(doc, path as number[]);
        return kind === "p" || kind === "h" ? (ops.getBlock(doc, path as number[]) as TextBlock | undefined) : undefined;
      };
      const usedElsewhere = (doc: Doc, id: string, self: TextBlock | undefined): boolean => {
        let used = false;
        eachTextBlock(doc.blocks, (b) => { if (b !== self && b.id === id) used = true; });
        return used;
      };

      // ---- repairs after every edit ----------------------------------------------------------------------------
      host.normalize((doc, selection) => {
        const ids = new Set<string>();
        let twice = false;
        let bare = false;
        const hashes: string[] = [];
        for (const block of doc.blocks) {
          const info = infoOf(block);
          for (const id of info.ids) { if (ids.has(id)) twice = true; ids.add(id); }
          hashes.push(...info.hashes);
          bare ||= info.bare;
        }
        const wanted = new Set(hashes.filter((h) => !ids.has(h)));
        if (!twice && wanted.size === 0 && !(options.headingIds && bare)) return { doc, selection };
        // The same id twice (a heading split, a block copied): the first keeps it.
        const seen = new Set<string>();
        let next = mapTextBlocks(doc, (b) => (!b.id ? b : seen.has(b.id) ? withId(b, "") : (seen.add(b.id), b)));
        // A heading a link points to by the id it would be given keeps that id from now on, so changing its words does not break the link.
        // With `headingIds`, every heading the caret is not in gets its id.
        const given = new Map<TextBlock, string>();
        for (const t of anchorTargets(next)) if (!t.stored) given.set(t.block, t.id);
        const focusTop = selection.focus.path[0];
        next = mapTextBlocks(next, (b, top) => {
          const id = given.get(b);
          return id && (wanted.has(id) || (options.headingIds && top !== focusTop)) ? withId(b, id) : b;
        });
        return { doc: next, selection };
      });

      // ---- anchors ---------------------------------------------------------------------------------------------
      host.command<string | { readonly id?: string }, { readonly id: string }>({
        name: "anchor.set", label: "Anchor",
        run: (ctx, arg) => {
          const id = (typeof arg === "string" ? arg : arg?.id ?? "").trim();
          const { doc, selection } = ctx.snapshot;
          const path = selection.focus.path;
          const block = textBlockAt(doc, path);
          if (!block || (id && (!ops.ANCHOR_ID.test(id) || usedElsewhere(doc, id, block)))) return false;
          return ctx.apply("anchor", (d, sel) => ({ doc: ops.mapBlockList(d, path, (blocks, i) => blocks.map((b, k) => (k === i ? withId(b as TextBlock, id) : b))), selection: sel }));
        },
        state: (s) => {
          const block = textBlockAt(s.doc, s.selection.focus.path);
          return { enabled: block !== undefined, value: { id: block?.id ?? "" } };
        },
      });
      // The places a link can lead to, as choices (`#id`, and the words). Running it with one moves the caret there.
      const choices = new WeakMap<Doc, FieldChoice[]>();
      const choicesOf = (doc: Doc): FieldChoice[] => {
        let list = choices.get(doc);
        if (!list) choices.set(doc, (list = anchorTargets(doc).map((t) => ({ value: `#${t.id}`, label: t.text || `#${t.id}` }))));
        return list;
      };
      host.command<string, FieldChoice[]>({
        name: "anchor.targets", label: "Go to a place in the document", mutates: false,
        run: (ctx, arg) => {
          const id = String(arg ?? "").replace(/^#/, "");
          const doc = ctx.snapshot.doc;
          const target = anchorTargets(doc).find((t) => t.id === id);
          const path = target && ops.containerPaths(doc).find((p) => ops.getBlock(doc, p) === target.block);
          if (!path) return false;
          ctx.apply("select", (d) => ({ doc: d, selection: ops.caret({ path, offset: 0 }) }));
          ctx.focus();
          return true;
        },
        state: (s) => {
          const list = choicesOf(s.doc);
          return { enabled: list.length > 0, value: list };
        },
      });

      // ---- opening a link --------------------------------------------------------------------------------------
      host.command<string, string>({
        name: "link.open", label: "Open link", mutates: false,
        run: (ctx, arg) => {
          const href = typeof arg === "string" ? arg : (editor.commands.state("link.set").value as { href?: string } | undefined)?.href ?? "";
          if (!href) return false;
          // A place in this document: the caret goes there. Anything else opens outside the editor.
          if (href.startsWith("#")) return ctx.run("anchor.targets", href);
          (options.openLink ?? ((h: string) => void (globalThis as { open?: (u: string, t: string, f: string) => unknown }).open?.(h, "_blank", "noopener,noreferrer")))(href);
          return true;
        },
        state: () => {
          const link = editor.commands.state("link.set");
          return { enabled: link.active, value: (link.value as { href?: string } | undefined)?.href ?? "" };
        },
      });

      // ---- pasting an address over selected text ---------------------------------------------------------------
      if (options.pasteLinks !== false) {
        host.pasteHandler((data) => {
          const { doc, selection } = editor.snapshot;
          const text = data.text?.trim() ?? "";
          const path = selection.focus.path;
          if (ops.isCollapsed(selection) || ops.pathKey(selection.anchor.path) !== ops.pathKey(path) || ops.kindAt(doc, path) === "pre") return undefined;
          if (!/^(https?:\/\/|mailto:)[^\s<>"]+$/i.test(text)) return undefined;
          // Rich clipboard content that is more than the address (a whole linked paragraph, say) is pasted as it is.
          if (data.html && ops.inlineText(ops.importHtml(data.html, editor.importOptions).blocks.flatMap((b) => (b.type === "p" ? b.content : []))).trim() !== text) return undefined;
          // Read the way the editor reads any link, so its content policy decides.
          const read = ops.importHtml(`<a href="${ops.escapeAttribute(text)}">.</a>`, editor.importOptions).blocks[0];
          const first = read?.type === "p" ? read.content[0] : undefined;
          const link = first?.type === "text" ? first.marks.find((m) => m.type === "link") : undefined;
          if (!link) return undefined;
          const from = Math.min(selection.anchor.offset, selection.focus.offset);
          const to = Math.max(selection.anchor.offset, selection.focus.offset);
          const content = ops.sliceInline(ops.getContent(doc, path), from, to)
            .map((n): Inline => (n.type === "text" ? { ...n, marks: [link, ...n.marks.filter((m: Mark) => m.type !== "link")] } : n));
          return [{ type: "p", content }];
        });
      }

      // ---- the interface -------------------------------------------------------------------------------------
      host.ui("toolbar.main", {
        kind: "dialog", id: "anchor", command: "anchor.set", label: "Anchor", icon: "anchor", group: "insert", order: 2.6,
        fields: [{ name: "id", type: "text", label: "Name (empty to remove)" }],
        messages: PROBLEMS,
        validate: (values, snapshot) => {
          const id = String(values.id ?? "");
          if (id === "") return undefined;
          if (!ops.ANCHOR_ID.test(id)) return { field: "id", key: "item.anchor.invalid", message: PROBLEMS["item.anchor.invalid"] };
          return usedElsewhere(snapshot.doc, id, textBlockAt(snapshot.doc, snapshot.selection.focus.path)) ? { field: "id", key: "item.anchor.taken", message: PROBLEMS["item.anchor.taken"] } : undefined;
        },
      });
      host.ui("toolbar.main", { kind: "button", id: "link-open", command: "link.open", icon: "link-open", label: "Open link", group: "insert", order: 2.5 });
    },
    // Ctrl+click (Cmd+click on Apple systems) on a link opens it, as a browser does outside the editor.
    view: (view) => {
      view.listen(view.element, "click", (e: MouseEvent) => {
        if (!(e.ctrlKey || e.metaKey)) return;
        const a = (e.target as Element | null)?.closest?.("a[href]");
        if (!a) return;
        e.preventDefault();
        view.engine.commands.run("link.open", a.getAttribute("href") ?? "");
      });
    },
  };
}
