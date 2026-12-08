// Saving a highlight as plain data, and finding it again in a document that was written out and read back. Positions alone do
// not survive that (a trailing space is trimmed, an empty paragraph in a cell is dropped), so the words and the text around
// them are saved too.
import { inlineText, type Doc } from "../model.ts";
import { comparePath, containerPaths, getContent, type Path, type Pos } from "../path.ts";
import type { Span } from "./map.ts";

/** A highlight as plain data an app can store. `v` is the format. */
export interface SavedHighlight {
  readonly v: 1;
  readonly from: Pos;
  readonly to: Pos;
  /** The highlighted words, paragraphs separated by line breaks. */
  readonly text: string;
  /** Up to 32 characters before and after them. */
  readonly before: string;
  readonly after: string;
}

const AROUND = 32;
/** This many matching characters on one side are enough to say an occurrence is in the same surroundings. */
const FITS = 8;

/** The document's text with a line break between containers, and where each container starts in it. */
function flat(doc: Doc): { text: string; paths: Path[]; starts: number[] } {
  const paths = containerPaths(doc);
  const starts: number[] = [];
  let text = "";
  paths.forEach((path, i) => {
    if (i > 0) text += "\n";
    starts.push(text.length);
    text += inlineText(getContent(doc, path));
  });
  return { text, paths, starts };
}

/** Where a position is in the flat text; a position whose container is gone counts as the start of the next one. */
function indexAt(whole: ReturnType<typeof flat>, pos: Pos): number {
  const i = whole.paths.findIndex((path) => comparePath(path, pos.path) >= 0);
  if (i < 0) return whole.text.length;
  const start = whole.starts[i] as number;
  return comparePath(whole.paths[i] as Path, pos.path) === 0 ? start + pos.offset : start;
}

/** The highlight as data to store with the document. */
export function saveSpan(doc: Doc, span: Span): SavedHighlight {
  const whole = flat(doc);
  const from = indexAt(whole, span.from);
  const to = indexAt(whole, span.to);
  return { v: 1, from: span.from, to: span.to, text: whole.text.slice(from, to), before: whole.text.slice(Math.max(0, from - AROUND), from), after: whole.text.slice(to, to + AROUND) };
}

const isPos = (value: unknown): value is Pos => {
  const pos = value as Pos | null;
  return !!pos && Array.isArray(pos.path) && pos.path.every((n) => Number.isInteger(n)) && Number.isInteger(pos.offset);
};
const isSaved = (value: unknown): value is SavedHighlight => {
  const s = value as SavedHighlight | null;
  return !!s && s.v === 1 && isPos(s.from) && isPos(s.to) && typeof s.text === "string" && typeof s.before === "string" && typeof s.after === "string";
};

/** Every run of whitespace as one space, and for each character left, where it was. */
function squeeze(text: string): { text: string; at: number[] } {
  let out = "";
  const at: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const space = /\s/.test(text[i] as string);
    if (space && out.endsWith(" ")) continue;
    out += space ? " " : (text[i] as string);
    at.push(i);
  }
  return { text: out, at };
}

/** The place of a flat index, as a position. */
function posAt(whole: ReturnType<typeof flat>, index: number): Pos {
  let i = whole.starts.length - 1;
  while (i > 0 && (whole.starts[i] as number) > index) i--;
  return { path: whole.paths[i] as Path, offset: index - (whole.starts[i] as number) };
}

/**
 * Where saved words are in a document: the occurrence whose surroundings match best, the nearest to the saved place among
 * equals. Null when the words are not there in their surroundings, or `saved` is not saved data.
 */
export function findSpan(doc: Doc, saved: unknown): Span | null {
  if (!isSaved(saved)) return null;
  const needle = squeeze(saved.text).text.trim();
  if (needle === "") return null;
  // The space touching the words may have been trimmed away, so the surroundings are compared without it.
  const before = squeeze(saved.before).text.trim();
  const after = squeeze(saved.after).text.trim();
  const whole = flat(doc);
  const hay = squeeze(whole.text);
  const wanted = indexAt(whole, saved.from);
  let best: { from: number; to: number; score: number; distance: number } | undefined;
  for (let i = hay.text.indexOf(needle); i >= 0; i = hay.text.indexOf(needle, i + 1)) {
    const left = hay.text.slice(0, i).trimEnd();
    const right = hay.text.slice(i + needle.length).trimStart();
    let l = 0;
    while (l < before.length && l < left.length && before[before.length - 1 - l] === left[left.length - 1 - l]) l++;
    let r = 0;
    while (r < after.length && r < right.length && after[r] === right[r]) r++;
    const fits = (before !== "" && l >= Math.min(FITS, before.length)) || (after !== "" && r >= Math.min(FITS, after.length)) || (before === "" && after === "");
    if (!fits) continue;
    const from = hay.at[i] as number;
    const to = (hay.at[i + needle.length - 1] as number) + 1;
    const score = l + r;
    const distance = Math.abs(from - wanted);
    if (!best || score > best.score || (score === best.score && distance < best.distance)) best = { from, to, score, distance };
  }
  return best ? { from: posAt(whole, best.from), to: posAt(whole, best.to) } : null;
}
