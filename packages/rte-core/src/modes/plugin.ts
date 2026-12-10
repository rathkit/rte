// The editing modes for fields that are not whole documents: inline text, a single line, plain text. One normalizer keeps the
// document a single paragraph, so typing, paste, drop, loading and commands all end up in the same shape and nothing else in the
// editor has to know which mode it is in.
import type { Doc, Inline } from "../model.ts";
import type { EditResult, Pos, Selection } from "../path.ts";
import type { Plugin, PluginHost } from "../plugin.ts";

/** `inline`: text with marks and line breaks. `single-line`: the same on one line. `plain`: text and line breaks only. */
export type Mode = "inline" | "single-line" | "plain";

/** The plugin id: one mode per editor. */
export const MODE_ID = "rathkit.mode";

const BLOCK_ITEMS = ["block", "quote", "code-block", "rule", "embed", "align-left", "align-center", "align-right", "align-justify", "direction-ltr", "direction-rtl", "outdent", "indent"];
const FORMAT_ITEMS = ["bold", "italic", "underline", "strike", "code", "superscript", "subscript", "clear-format", "text-color", "highlight", "link", "unlink"];

/** Where a position in the old document ended up: which line, and how far along it. */
type Spot = readonly [line: number, column: number];

/** The words of a document read in a mode, one line per paragraph, joined with newlines. */
export function plainText(doc: Doc): string {
  const text = (content: readonly Inline[]): string => content.map((n) => (n.type === "text" ? n.text : n.type === "br" ? "\n" : "")).join("");
  return doc.blocks.map((b) => ("content" in b ? text(b.content as readonly Inline[]) : "")).join("\n");
}

function normalizer(kind: Mode, host: PluginHost): (doc: Doc, selection: Selection) => EditResult {
  const { ops } = host;
  const single = kind === "single-line";
  const plain = kind === "plain";

  const fits = (node: Inline): boolean =>
    node.type === "br" ? !single : node.type === "text" && !node.text.includes("\n") && !(plain && node.marks.length > 0);

  /** Already the shape this mode keeps. Checked on every edit, so it looks and does not build. */
  const settled = (doc: Doc): boolean => {
    const [first] = doc.blocks;
    return doc.blocks.length === 1 && first?.type === "p" && Object.keys(first).length === 2 && first.content.every(fits);
  };

  return (doc, selection) => {
    if (settled(doc)) return { doc, selection };
    const lines: Inline[][] = [[]];
    const spots = new Map<string, Spot[]>();
    const here = (): Spot => [lines.length - 1, ops.inlineLength(lines[lines.length - 1] as Inline[])];
    let first = true;
    doc.blocks.forEach((block, index) => {
      if (ops.isNotes(block)) return;
      for (const path of ops.blockContainers(block, [index])) {
        if (!first) lines.push([]);
        first = false;
        const found: Spot[] = [here()];
        for (const node of ops.getContent(doc, path)) {
          if (node.type === "text") {
            node.text.split("\n").forEach((part, i) => {
              if (i > 0) { lines.push([]); found.push(here()); }
              const line = lines[lines.length - 1] as Inline[];
              const column = ops.inlineLength(line);
              if (part !== "") line.push({ type: "text", text: part, marks: plain ? [] : node.marks });
              for (let at = 1; at <= part.length; at++) found.push([lines.length - 1, column + at]);
            });
          } else {
            // A line break ends the line; a picture or a note is left out, and a position beside it stays where it was.
            if (node.type === "br") lines.push([]);
            found.push(here());
          }
        }
        spots.set(ops.pathKey(path), found);
      }
    });

    const now = host.editor.snapshot.doc;
    const current = settled(now) ? JSON.stringify((now.blocks[0] as { content: readonly Inline[] }).content) : undefined;
    const same = (content: readonly Inline[]): boolean => current !== undefined && JSON.stringify(content) === current;

    const starts: number[] = [];
    let content: Inline[] = [];
    // A line break asked for on a single line, with nothing else changed, is no change at all.
    const focus = spots.get(ops.pathKey(selection.focus.path))?.[selection.focus.offset];
    const split = single && lines.length === 2 && focus?.[0] === 1 && focus[1] === 0 && same(ops.normalizeInline(lines.flat()));
    for (const line of lines) {
      const last = content[content.length - 1];
      const next = line[0];
      if (single && !split && next && last?.type === "text" && next.type === "text" && !/\s$/.test(last.text) && !/^\s/.test(next.text)) {
        content.push({ type: "text", text: " ", marks: [] });
      } else if (!single && starts.length > 0) content.push({ type: "br" });
      starts.push(ops.inlineLength(content));
      content.push(...line);
    }
    content = [...ops.normalizeInline(content)];

    const length = ops.inlineLength(content);
    const map = (pos: Pos): Pos => {
      const spot = spots.get(ops.pathKey(pos.path))?.[pos.offset];
      return { path: [0], offset: spot ? Math.min((starts[spot[0]] as number) + spot[1], length) : length };
    };
    const mapped: Selection = { anchor: map(selection.anchor), focus: map(selection.focus) };
    // The document the editor already holds, when this comes to the same thing: no change, and no undo step.
    return { doc: same(content) ? now : { blocks: [{ type: "p", content }] }, selection: mapped };
  };
}

/** Keeps the editor to inline text, a single line or plain text. Use one, with no plugin that adds blocks. */
export function mode(kind: Mode): Plugin {
  return {
    id: MODE_ID,
    api: "1",
    setup(host) {
      const normalize = normalizer(kind, host);
      host.normalize(normalize);
      // What is pasted is put in shape before it goes in, so it joins the text at the caret instead of splitting it.
      host.pasteTransform((blocks) => normalize({ blocks }, host.ops.caret({ path: [0], offset: 0 })).doc.blocks);
      host.exportOptions({ inline: true });
      const restore = (kind === "plain" ? [...BLOCK_ITEMS, ...FORMAT_ITEMS] : BLOCK_ITEMS).map((id) => host.editor.ui.remove("toolbar.main", id));
      return () => { for (const put of restore.reverse()) put(); };
    },
    view(view) {
      if (kind !== "single-line") return;
      const element = view.element as { setAttribute(name: string, value: string): void };
      // After the editor has set its own attributes, which it does once its plugins are in.
      queueMicrotask(() => element.setAttribute("aria-multiline", "false"));
    },
  };
}
