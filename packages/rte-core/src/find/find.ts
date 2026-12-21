// Finding text in a document and replacing it. Pure functions over the document, like the other edit operations. A match lies inside one
// container (paragraph, list item, cell...): text is searched as written, so a match never runs across a line break's paragraph or a cell.
import { insertText, sliceInline } from "../edit.ts";
import { inlineText } from "../model.ts";
import type { Doc } from "../model.ts";
import { caret, containerPaths, getContent, pathKey, type EditResult, type Path, type Pos, type Selection } from "../path.ts";

/** A stretch of the document, from one position to a later one: what a search limited to the selection looks inside. */
export interface Scope {
  readonly from: Pos;
  readonly to: Pos;
}

/** A search: the text, whether case and whole words matter, whether accents are folded, and the part of the document to search. */
export interface Search {
  readonly query: string;
  readonly matchCase: boolean;
  readonly wholeWord: boolean;
  /** Letters match with or without their accents (é finds e, and the other way round). Off when missing. */
  readonly foldAccents?: boolean;
  /** Only what lies wholly inside this stretch is found. Everything when missing. */
  readonly scope?: Scope | undefined;
}

/** One match of a search: the container it is in and the range of characters. */
export interface Match {
  readonly path: Path;
  readonly from: number;
  readonly to: number;
}

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** One letter without its accents: é is e, and an accent mark standing alone is nothing. A letter that is not an accented form of another (ø, ß) stays. */
function foldChar(ch: string): string {
  const decomposed = ch.normalize("NFD");
  const bare = decomposed.replace(/\p{M}/gu, "");
  return bare === decomposed ? ch : bare;
}

/** The text with its accents taken off, and for each character of it where it began and ended in the text it came from. */
function foldText(text: string): { folded: string; starts: number[]; ends: number[] } {
  let folded = "";
  const starts: number[] = [];
  const ends: number[] = [];
  let last = 0; // where the previous character's pieces begin in `starts`
  let i = 0;
  for (const ch of text) {
    const piece = foldChar(ch);
    const end = i + ch.length;
    if (piece === "") {
      // An accent mark on its own belongs to the letter before it.
      for (let k = last; k < ends.length; k++) ends[k] = end;
    } else {
      last = starts.length;
      for (let k = 0; k < piece.length; k++) { starts.push(i); ends.push(end); }
      folded += piece;
    }
    i = end;
  }
  return { folded, starts, ends };
}

/** The order containers come in, to compare where things are. */
const orderOf = (doc: Doc): ((path: Path) => number) => {
  const order = new Map(containerPaths(doc).map((p, i) => [pathKey(p), i]));
  return (path) => order.get(pathKey(path)) ?? 0;
};

/** Every place the query occurs, in document order. An empty query finds nothing. */
export function findMatches(doc: Doc, search: Search): Match[] {
  const query = search.foldAccents ? Array.from(search.query, foldChar).join("") : search.query;
  if (query === "") return [];
  const word = "[\\p{L}\\p{M}\\p{N}_]";
  const body = escapeRegExp(query);
  const pattern = new RegExp(search.wholeWord ? `(?<!${word})${body}(?!${word})` : body, search.matchCase ? "gu" : "giu");
  const { scope } = search;
  const order = scope ? orderOf(doc) : undefined;
  const found: Match[] = [];
  for (const path of containerPaths(doc)) {
    // Inside a scope, a container is looked at only between the scope's ends.
    let lo = 0;
    let hi = Infinity;
    if (scope && order) {
      const here = order(path);
      if (here < order(scope.from.path) || here > order(scope.to.path)) continue;
      if (here === order(scope.from.path)) lo = scope.from.offset;
      if (here === order(scope.to.path)) hi = scope.to.offset;
    }
    const text = inlineText(getContent(doc, path));
    const map = search.foldAccents ? foldText(text) : undefined;
    const subject = map ? map.folded : text;
    if (subject.length < query.length) continue;
    for (const m of subject.matchAll(pattern)) {
      if (m[0].length === 0) continue;
      const from = map ? (map.starts[m.index] as number) : m.index;
      const to = map ? (map.ends[m.index + m[0].length - 1] as number) : m.index + m[0].length;
      if (from >= lo && to <= hi) found.push({ path, from, to });
    }
  }
  return found;
}

/** The stretch a selection covers, from its earlier end to its later one; none when it is only a caret. */
export function scopeOf(doc: Doc, sel: Selection): Scope | undefined {
  const order = orderOf(doc);
  const a = sel.anchor;
  const f = sel.focus;
  if (order(a.path) === order(f.path) && a.offset === f.offset) return undefined;
  const forward = order(a.path) < order(f.path) || (order(a.path) === order(f.path) && a.offset < f.offset);
  return forward ? { from: a, to: f } : { from: f, to: a };
}

/** The stretch after matches inside it have been replaced by `text`: its end moves with the text that came before it in the same container. */
export function moveScope(scope: Scope, matches: readonly Match[], text: string): Scope {
  let delta = 0;
  for (const m of matches) if (pathKey(m.path) === pathKey(scope.to.path) && m.to <= scope.to.offset) delta += text.length - (m.to - m.from);
  return delta === 0 ? scope : { from: scope.from, to: { path: scope.to.path, offset: scope.to.offset + delta } };
}

const selectionOf = (m: Match): Selection => ({ anchor: { path: m.path, offset: m.from }, focus: { path: m.path, offset: m.to } });

/** Which match the selection is exactly on, or -1. */
export function currentMatch(matches: readonly Match[], sel: Selection): number {
  const a = sel.anchor;
  const f = sel.focus;
  if (pathKey(a.path) !== pathKey(f.path)) return -1;
  const from = Math.min(a.offset, f.offset);
  const to = Math.max(a.offset, f.offset);
  return matches.findIndex((m) => pathKey(m.path) === pathKey(a.path) && m.from === from && m.to === to);
}

/** The match to go to from the selection: the next one after it (or the previous one before it), wrapping round at the ends. */
export function stepMatch(doc: Doc, matches: readonly Match[], sel: Selection, direction: "next" | "previous"): number {
  return stepFrom(doc, matches, sel, direction).index;
}

/** Like `stepMatch`, and says whether it had to wrap round the end of the document to find the match. */
export function stepFrom(doc: Doc, matches: readonly Match[], sel: Selection, direction: "next" | "previous"): { readonly index: number; readonly wrapped: boolean } {
  if (matches.length === 0) return { index: -1, wrapped: false };
  const order = new Map(containerPaths(doc).map((p, i) => [pathKey(p), i]));
  const at = (path: Path, offset: number): number => (order.get(pathKey(path)) ?? 0) * 1e9 + offset;
  const first = at(sel.anchor.path, sel.anchor.offset);
  const second = at(sel.focus.path, sel.focus.offset);
  const start = Math.min(first, second);
  const end = Math.max(first, second);
  if (direction === "next") {
    // From the end of the selection, so a selected match steps on to the one after it.
    const hit = matches.findIndex((m) => at(m.path, m.from) >= (currentMatch(matches, sel) >= 0 ? end : start));
    return hit === -1 ? { index: 0, wrapped: true } : { index: hit, wrapped: false };
  }
  for (let i = matches.length - 1; i >= 0; i--) if (at((matches[i] as Match).path, (matches[i] as Match).from) < start) return { index: i, wrapped: false };
  return { index: matches.length - 1, wrapped: true };
}

/** Selects one match. */
export function selectMatch(doc: Doc, matches: readonly Match[], index: number, sel: Selection): EditResult {
  const m = matches[index];
  return m ? { doc, selection: selectionOf(m) } : { doc, selection: sel };
}

/** Puts the text in place of one match, in the formatting of the match's first character (the whole match usually has one). */
function replaceAt(doc: Doc, match: Match, text: string): EditResult {
  const first = sliceInline(getContent(doc, match.path), match.from, match.from + 1)[0];
  return insertText(doc, selectionOf(match), text, first?.type === "text" ? first.marks : []);
}

/** Replaces every match, last first so earlier ones keep their places. The text takes the formatting of what it replaces. */
export function replaceMatches(doc: Doc, matches: readonly Match[], text: string): Doc {
  let next = doc;
  for (let i = matches.length - 1; i >= 0; i--) next = replaceAt(next, matches[i] as Match, text).doc;
  return next;
}

/** Replaces one match and puts the caret after the new text. */
export function replaceOne(doc: Doc, match: Match, text: string): EditResult {
  const result = replaceAt(doc, match, text);
  return { doc: result.doc, selection: caret({ path: match.path, offset: match.from + text.length }) };
}
