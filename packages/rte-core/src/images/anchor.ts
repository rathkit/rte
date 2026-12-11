// Where an upload was started, followed through the edits made while it was sent. Two versions of a document are compared; the answer is
// the same place in the new one, or undefined when it cannot be told (the text around it was replaced, or its block was changed
// in a way that moved it): a lost place is better than a wrong one, and the image then goes in at the caret.
import { inlineText, type Doc } from "../model.ts";
import { getContent, kindAt, type Pos } from "../path.ts";

export function mapAnchor(before: Doc, after: Doc, at: Pos): Pos | undefined {
  if (before === after) return at;
  const top = at.path[0] ?? 0;
  const block = before.blocks[top];
  // The same block object: nothing in it changed, only blocks before it may have been added or removed.
  const moved = block ? after.blocks.indexOf(block) : -1;
  if (moved !== -1) return moved === top ? at : { path: [moved, ...at.path.slice(1)], offset: at.offset };
  // The block was edited where it is (typing in it, a paragraph inside a list or table): compare the text of the container.
  if (after.blocks.length !== before.blocks.length || kindAt(after, at.path) === undefined || kindAt(after, at.path) !== kindAt(before, at.path)) return undefined;
  const a = inlineText(getContent(before, at.path));
  const b = inlineText(getContent(after, at.path));
  const most = Math.min(a.length, b.length);
  let start = 0;
  while (start < most && a[start] === b[start]) start++;
  let end = 0;
  while (end < most - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
  if (at.offset <= start) return at;
  return at.offset >= a.length - end ? { path: at.path, offset: at.offset + b.length - a.length } : undefined;
}
