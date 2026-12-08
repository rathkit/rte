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

interface Flat {
  readonly text: string;
  readonly paths: readonly Path[];
  readonly starts: readonly number[];
  squeezed?: { text: string; at: number[] };
}
// Documents are never changed once made, so each is read once, however many highlights are saved or found in it.
const flats = new WeakMap<Doc, Flat>();

/** The document's text with a line break between containers, and where each container starts in it. */
function flat(doc: Doc): Flat {
  const hit = flats.get(doc);
  if (hit) return hit;
  const paths = containerPaths(doc);
  const starts: number[] = [];
  const parts: string[] = [];
  let length = 0;
  for (const path of paths) {
    const text = inlineText(getContent(doc, path));
    if (parts.length > 0) length += 1;
    starts.push(length);
    parts.push(text);
    length += text.length;
  }
  const made = { text: parts.join("\n"), paths, starts };
  flats.set(doc, made);
  return made;
}

/** The first index for which `past` holds, in a list where it holds from some point on. */
function first(length: number, past: (i: number) => boolean): number {
  let low = 0;
  let high = length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (past(mid)) high = mid; else low = mid + 1;
  }
  return low;
}

/** Where a position is in the flat text; a position whose container is gone counts as the start of the next one. */
function indexAt(whole: Flat, pos: Pos): number {
  const i = first(whole.paths.length, (k) => comparePath(whole.paths[k] as Path, pos.path) >= 0);
  if (i === whole.paths.length) return whole.text.length;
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
  const out: string[] = [];
  const at: number[] = [];
  let spaced = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i] as string;
    const space = /\s/.test(char);
    if (space && spaced) continue;
    spaced = space;
    out.push(space ? " " : char);
    at.push(i);
  }
  return { text: out.join(""), at };
}

/** The place of a flat index, as a position. */
function posAt(whole: Flat, index: number): Pos {
  const i = Math.max(0, first(whole.starts.length, (k) => (whole.starts[k] as number) > index) - 1);
  return { path: whole.paths[i] as Path, offset: index - (whole.starts[i] as number) };
}

/**
 * Where saved words are in a document: the occurrence whose surroundings match best, the nearest to the saved place among
 * equals; or, when no surroundings match, the one still exactly at the saved place. Null otherwise, or when `saved` is not
 * saved data.
 */
export function findSpan(doc: Doc, saved: unknown): Span | null {
  if (!isSaved(saved)) return null;
  const needle = squeeze(saved.text).text.trim();
  if (needle === "") return null;
  // The space touching the words may have been trimmed away, so the surroundings are compared without it.
  const before = squeeze(saved.before).text.trim();
  const after = squeeze(saved.after).text.trim();
  const whole = flat(doc);
  const hay = (whole.squeezed ??= squeeze(whole.text));
  const wanted = indexAt(whole, saved.from);
  const placed = whole.paths.some((path) => comparePath(path, saved.from.path) === 0);
  let best: { from: number; to: number; score: number; distance: number } | undefined;
  for (let i = hay.text.indexOf(needle); i >= 0; i = hay.text.indexOf(needle, i + 1)) {
    const left = hay.text[i - 1] === " " ? i - 1 : i;
    const right = hay.text[i + needle.length] === " " ? i + needle.length + 1 : i + needle.length;
    let l = 0;
    while (l < before.length && l < left && before[before.length - 1 - l] === hay.text[left - 1 - l]) l++;
    let r = 0;
    while (r < after.length && right + r < hay.text.length && after[r] === hay.text[right + r]) r++;
    const fits = (before !== "" && l >= Math.min(FITS, before.length)) || (after !== "" && r >= Math.min(FITS, after.length)) || (before === "" && after === "");
    const from = hay.at[i] as number;
    const distance = Math.abs(from - wanted);
    if (!fits && !(placed && distance === 0)) continue;
    const to = (hay.at[i + needle.length - 1] as number) + 1;
    const score = fits ? l + r : -1;
    if (!best || score > best.score || (score === best.score && distance < best.distance)) best = { from, to, score, distance };
  }
  return best ? { from: posAt(whole, best.from), to: posAt(whole, best.to) } : null;
}
