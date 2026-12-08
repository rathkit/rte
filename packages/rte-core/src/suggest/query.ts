// What is being asked for at the caret, and putting the answer in its place. No page needed.
import type { Doc } from "../model.ts";
import type { Ops } from "../ops.ts";
import type { EditResult, Path, Selection } from "../path.ts";

/** The trigger and what was typed after it: where they are, and the words after the trigger. */
export interface Query {
  readonly path: Path;
  readonly from: number;
  readonly to: number;
  readonly query: string;
}

/** The query ending at the caret, if the trigger starts a word there and no space follows it. Code has none. */
export function queryAt(ops: Ops, doc: Doc, selection: Selection, trigger: string, longest: number): Query | undefined {
  if (!ops.isCollapsed(selection)) return undefined;
  const { path, offset } = selection.focus;
  if (ops.getBlock(doc, path)?.type === "pre") return undefined;
  // One character for each place in the text, so offsets can be counted in it: a break or a picture reads as a space.
  let before = "";
  let code = false;
  for (const node of ops.getContent(doc, path)) {
    if (before.length >= offset) break;
    const text = node.type === "text" ? node.text.slice(0, offset - before.length) : " ";
    before += text;
    if (node.type === "text") code = node.marks.some((m) => m.type === "code");
    else code = false;
  }
  const from = before.lastIndexOf(trigger);
  if (code || from === -1 || (from > 0 && !/\s/.test(before[from - 1] as string))) return undefined;
  const query = before.slice(from + trigger.length);
  if (query.length > longest || /\s/.test(query)) return undefined;
  return { path, from, to: offset, query };
}

/** Puts `text` where the query was, as a link when there is an address the editor allows, and a space after it. */
export function put(ops: Ops, doc: Doc, found: Query, what: { readonly text: string; readonly href?: string | undefined }): EditResult {
  const { path, from, to } = found;
  const range: Selection = { anchor: { path, offset: from }, focus: { path, offset: to } };
  const linked = what.href === undefined ? undefined : ops.setLink(doc, range, what.href, false, what.text);
  const done = linked && linked.doc !== doc ? linked : ops.insertText(doc, range, what.text);
  const end = done.selection.focus.offset >= done.selection.anchor.offset ? done.selection.focus : done.selection.anchor;
  const next = ops.getContent(done.doc, path);
  const after = ops.inlineText(ops.sliceInline(next, end.offset, end.offset + 1));
  if (after === " " || after === " ") return { doc: done.doc, selection: ops.caret({ path, offset: end.offset + 1 }) };
  return ops.insertText(done.doc, ops.caret(end), " ", []);
}
