// Embeds: a page or a video from an approved provider, shown in a frame. The core reads, draws (as a card), writes and removes the
// embed block; this adds the providers, the command and its dialog, pasting an address, and the repair that keeps only approved
// embeds at the top level. Closed by default: with no providers nothing is an embed, on any path.
import type { EmbedFrame } from "../import.ts";
import type { Block, Doc, Embed, Inline } from "../model.ts";
import type { EditResult, Selection } from "../path.ts";
import type { Plugin } from "../plugin.ts";
import { approveEmbed, type EmbedProvider } from "./providers.ts";

/** The id of the embeds plugin. */
export const EMBEDS_ID = "rathkit.embeds";

/** How embeds are handled: the providers that may be embedded (none by default), and whether the frame loads at once or waits for Load. */
export interface EmbedsOptions {
  /** The providers that may be embedded. The default, none, means no embeds. */
  readonly providers?: readonly EmbedProvider[];
  /** Show the frame while editing, without waiting for Load. Default false: a card, and no request until a person asks. */
  readonly live?: boolean;
}

/** Problems with the embed dialog, in English by message id. */
const PROBLEMS = {
  "item.embed.refused": "That address is not from an approved provider.",
  "item.embed.title": "Give the embedded content a title: it is the frame's name for screen readers.",
} as const;

/** `embed.insert` takes this. */
export interface EmbedInsert { readonly url: string; readonly title: string; readonly ratio?: Embed["ratio"] | undefined; readonly caption?: string | undefined }

/** The embeds plugin without the part on the page (no Load button); `./index.ts` adds it. */
export function embedsEngine(options: EmbedsOptions = {}): Plugin {
  const providers = options.providers ?? [];
  const approve = (value: string): string | undefined => approveEmbed(providers, value)?.src;
  return {
    id: EMBEDS_ID,
    api: "1.x",
    setup(host) {
      const { ops } = host;
      const { editor } = host;
      // A frame in markup is an embed when a provider approves its address: the title is the frame's own, else the name of its host, and
      // the shape is read back only in exactly the form the export writes.
      host.importOptions({
        embedFrame: (frame: EmbedFrame): Embed | undefined => {
          const src = approve(frame.src);
          if (!src) return undefined;
          const ratio = /^width: 100%; aspect-ratio: (16 \/ 9|4 \/ 3|1 \/ 1); border: 0;$/.exec(frame.style.trim())?.[1]?.replace(" / ", ":") as Embed["ratio"];
          return { type: "embed", src, title: frame.title.trim().slice(0, 200) || new URL(src).hostname, ...(ratio && ratio !== "16:9" ? { ratio } : {}) };
        },
      });

      /** The block as a new top-level block after the one holding the caret (in place of an empty paragraph, or of the one it replaces), with a paragraph after it. */
      const insert = (doc: Doc, selection: Selection, embed: Embed, replacing = false): EditResult => {
        const top = selection.focus.path[0] ?? 0;
        const current = doc.blocks[top];
        const empty = replacing || (current?.type === "p" && current.content.length === 0 && selection.focus.path.length === 1);
        const at = empty ? top : top + 1;
        const blocks: Block[] = [...doc.blocks.slice(0, at), embed, { type: "p", content: [] }, ...doc.blocks.slice(empty ? top + 1 : at)];
        return { doc: { blocks }, selection: ops.caret({ path: [at + 1], offset: 0 }) };
      };

      host.command<EmbedInsert, never>({
        name: "embed.insert",
        label: "Embed",
        run: (ctx, arg) => {
          const src = approve(String(arg?.url ?? ""));
          const title = String(arg?.title ?? "").trim().slice(0, 200);
          if (!src || title === "") return false;
          const caption = String(arg?.caption ?? "").trim().slice(0, 1000);
          const embed: Embed = { type: "embed", src, title, ...(arg.ratio === "4:3" || arg.ratio === "1:1" ? { ratio: arg.ratio } : {}), ...(caption ? { caption } : {}) };
          return ctx.apply("embed", (doc, sel) => insert(doc, sel, embed));
        },
      });

      // A bare address pasted into an empty paragraph first goes in as a link (one step, whoever made the link), then becomes an embed (a
      // second step), so Undo once gives the link. Anywhere else it is pasted as before.
      host.command<void, never>({
        name: "embed.fromLink",
        label: "Embed the link",
        run: (ctx) => ctx.apply("embed", (doc, sel) => {
          const path = sel.focus.path;
          const block = path.length === 1 ? doc.blocks[path[0] as number] : undefined;
          const only = block?.type === "p" && block.content.length === 1 ? block.content[0] : undefined;
          const link = only?.type === "text" ? only.marks.find((m) => m.type === "link") : undefined;
          const src = link?.type === "link" && only?.type === "text" && only.text === link.href ? approve(link.href) : undefined;
          if (!src) return { doc, selection: sel };
          return insert(doc, sel, { type: "embed", src, title: new URL(src).hostname }, true);
        }),
      });
      host.pasteTransform((blocks) => {
        const [only, ...rest] = blocks;
        const text = only?.type === "p" && only.content.length === 1 ? only.content[0] : undefined;
        const link = text?.type === "text" ? text.marks.find((m) => m.type === "link") : undefined;
        if (rest.length > 0 || link?.type !== "link" || text?.type !== "text" || text.text !== link.href || !approve(link.href)) return blocks;
        const { doc, selection } = editor.snapshot;
        const here = selection.focus.path;
        const block = here.length === 1 && ops.isCollapsed(selection) ? doc.blocks[here[0] as number] : undefined;
        if (block?.type !== "p" || block.content.length > 0) return blocks;
        // A paste can wait for others to change the blocks (an upload), so the conversion runs after the paste has gone in: at the next change.
        const stop = editor.subscribe((now, before) => {
          if (now.doc === before.doc) return;
          stop();
          clearTimeout(give);
          queueMicrotask(() => { editor.commands.run("embed.fromLink"); });
        });
        const give = setTimeout(stop, 5000);
        return blocks;
      });

      // Only approved embeds, and only at the top level, stay, whatever was loaded or pasted, so a changed list cannot leave a frame that is no
      // longer approved. An approved one that ended up inside something (a quote made round a range that held it) is lifted out and put
      // after the top-level block it was in, so wrapping a range never loses one.
      host.normalize((doc, selection) => {
        let changed = false;
        let lifted: Embed[] = [];
        const clean = (blocks: readonly Block[], top: boolean): readonly Block[] => {
          const out = blocks.flatMap((block): Block[] => {
            if (block.type === "embed") {
              const keep = approve(block.src) !== undefined;
              if (!keep || !top) changed = true;
              if (keep && !top) lifted.push(block);
              return keep && top ? [block] : [];
            }
            let next: Block = block;
            if (block.type === "quote") { const inner = clean(block.blocks, false); if (inner !== block.blocks) next = { ...block, blocks: inner }; }
            if (block.type === "table") {
              const rows = block.rows.map((row) => row.map((cell) => { const inner = clean(cell.blocks, false); return inner === cell.blocks ? cell : { ...cell, blocks: inner }; }));
              if (!rows.every((row, r) => row.every((cell, c) => cell === block.rows[r]?.[c]))) next = { ...block, rows };
            }
            if (block.type === "ul" || block.type === "ol") {
              const items = block.items.map((item) => {
                const children = clean(item.children, false) as typeof item.children;
                return children === item.children ? item : { ...item, children };
              });
              if (!items.every((item, i) => item === block.items[i])) next = { ...block, items };
            }
            if (top && lifted.length > 0) { const after = lifted; lifted = []; return [next, ...after]; }
            return [next];
          });
          return out.length === blocks.length && out.every((b, i) => b === blocks[i]) ? blocks : out;
        };
        const blocks = clean(doc.blocks, true);
        if (!changed) return { doc, selection };
        const next = ops.fixup({ blocks });
        return { doc: next, selection: { anchor: ops.clampPos(next, selection.anchor), focus: ops.clampPos(next, selection.focus) } };
      });

      host.ui("toolbar.main", {
        kind: "dialog", id: "embed", command: "embed.insert", label: "Embed", icon: "embed", group: "insert", order: 3.5,
        fields: [
          { name: "url", type: "url", label: "Address", required: true },
          { name: "title", type: "text", label: "Title (its name for screen readers)", required: true },
          { name: "ratio", type: "choice", label: "Shape", choices: [{ value: "16:9", label: "16:9" }, { value: "4:3", label: "4:3" }, { value: "1:1", label: "1:1" }] },
          { name: "caption", type: "text", label: "Caption" },
        ],
        messages: PROBLEMS,
        validate: (values) => {
          if (!approve(String(values.url ?? ""))) return { field: "url", key: "item.embed.refused", message: PROBLEMS["item.embed.refused"] };
          return String(values.title ?? "").trim() === "" ? { field: "title", key: "item.embed.title", message: PROBLEMS["item.embed.title"] } : undefined;
        },
      });
    },
  };
}
