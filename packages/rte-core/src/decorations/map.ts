// Moves highlighted stretches from one version of a document to the next by comparing the two, so it covers every command,
// plugin and undo without any of them reporting what they did. Costs the part that changed: blocks that are the same object
// in both are skipped.
import { inlineText, type Block, type Doc } from "../model.ts";
import { blockContainers, comparePath, containerPaths, getBlock, getContent, kindAt, pathKey, type Path, type Pos, type Selection } from "../path.ts";

/** A stretch of text, `from` before `to` in reading order. */
export interface Span {
  readonly from: Pos;
  readonly to: Pos;
}
/** What the person had selected before an edit and where the caret was after it. */
export interface EditHint {
  readonly selection: Selection;
  readonly caret: Pos;
}

/** Between the texts of two containers; never part of a container's own text. */
const SEP = " ";
/** Beyond this many single-character changes the changed part is taken to be all new: a lost highlight is better than a wrong one. */
const MOST_CHANGES = 1000;
/** Matching stretches shorter than this inside a changed part are chance, not the same text. */
const SHORTEST_RUN = 3;
/** A character of a word, in the scripts that put spaces between words (elsewhere a "word" would be a whole sentence). */
const WORD = /[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Armenian}\p{Script=Georgian}\p{Script=Hebrew}\p{Script=Arabic}\p{Script=Devanagari}\p{Script=Hangul}\p{N}\p{M}_]/u;
const inWord = (char: string | undefined): boolean => char !== undefined && WORD.test(char);

interface Box {
  readonly path: Path;
  /** The same object while the container's text is untouched, however it moved. */
  readonly key: object;
  readonly text: string;
}

function boxes(doc: Doc, from: number, to: number): Box[] {
  const out: Box[] = [];
  for (let b = from; b < to; b++) {
    for (const path of blockContainers(doc.blocks[b] as Block, [b])) {
      const content = getContent(doc, path);
      out.push({ path, key: kindAt(doc, path) === "pre" ? (getBlock(doc, path) as object) : content, text: inlineText(content) });
    }
  }
  return out;
}

/** The keys that appear exactly once, and where. */
function once(list: readonly Box[]): Map<object, number> {
  const seen = new Map<object, number>();
  list.forEach((box, i) => seen.set(box.key, seen.has(box.key) ? -1 : i));
  return seen;
}

/** The joined text of the containers that have to be compared, and where each starts in it. */
function flat(list: readonly Box[], skip: ReadonlySet<number>): { text: string; starts: Map<number, number>; order: number[] } {
  const starts = new Map<number, number>();
  const order: number[] = [];
  let text = "";
  list.forEach((box, i) => {
    if (skip.has(i)) return;
    if (order.length > 0) text += SEP;
    starts.set(i, text.length);
    order.push(i);
    text += box.text;
  });
  return { text, starts, order };
}

/** Matching runs `[inA, inB, length]` of the shortest edit from `a` to `b` (Myers), or null when it takes too many changes. */
function matches(a: string, b: string): [number, number, number][] | null {
  const n = a.length;
  const m = b.length;
  if (n === 0 || m === 0) return [];
  const limit = Math.min(MOST_CHANGES, n + m);
  const off = limit + 1;
  const v = new Int32Array(2 * limit + 3);
  const trace: Int32Array[] = [];
  const at = (row: Int32Array, i: number): number => row[i] as number;
  for (let d = 0; d <= limit; d++) {
    trace.push(v.slice(off - d, off + d + 1));
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && at(v, off + k - 1) < at(v, off + k + 1)) ? at(v, off + k + 1) : at(v, off + k - 1) + 1;
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) { x++; y++; }
      v[off + k] = x;
      if (x < n || y < m) continue;
      // Walk the recorded rows back to the start, collecting the diagonals.
      const runs: [number, number, number][] = [];
      for (let e = d; e > 0; e--) {
        const row = trace[e] as Int32Array;
        const j = x - y;
        const down = j === -e || (j !== e && at(row, j - 1 + e) < at(row, j + 1 + e));
        const px = at(row, (down ? j + 1 : j - 1) + e);
        const sx = down ? px : px + 1;
        if (x > sx) runs.push([sx, sx - j, x - sx]);
        x = px;
        y = px - (down ? j + 1 : j - 1);
      }
      if (x > 0) runs.push([0, 0, x]);
      return runs;
    }
  }
  return null;
}

/**
 * Where something was put in place of something else, the letters the two happen to share at its edges are not the old word:
 * what is left of a word the replacement cuts into goes with it. Plain insertions and deletions are left alone.
 */
function wholeWords(map: Int32Array, s: string, t: string): void {
  const gaps: [number, number, number, number][] = [];
  let lastS = -1;
  let lastT = -1;
  for (let i = 0; i <= s.length; i++) {
    const j = i < s.length ? (map[i] as number) : t.length;
    if (j < 0) continue;
    if (i - lastS > 1 && j - lastT > 1) gaps.push([lastS + 1, i, lastT + 1, j]);
    lastS = i;
    lastT = j;
  }
  for (let [from, to, inFrom, inTo] of gaps) {
    while (from > 0 && map[from - 1] === inFrom - 1 && inWord(s[from - 1]) && (inWord(s[from]) || inWord(t[inFrom]))) {
      map[--from] = -1;
      inFrom--;
    }
    while (to < s.length && map[to] === inTo && inWord(s[to]) && (inWord(s[to - 1]) || inWord(t[inTo - 1]))) {
      map[to++] = -1;
      inTo++;
    }
  }
}

/** For every character of `s`, where it is in `t`, or -1 when it is gone. `gaveUp` when the two differ too much to compare. */
function align(s: string, t: string, hint?: { a: number; b: number; c: number }): { map: Int32Array; gaveUp: boolean } {
  const map = new Int32Array(s.length).fill(-1);
  const keep = (from: number, to: number, length: number): void => { for (let i = 0; i < length; i++) map[from + i] = to + i; };
  // A person's edit replaces what was selected (or the character beside the caret) and leaves the caret after what it put there.
  if (hint && hint.c >= hint.a && s.slice(0, hint.a) === t.slice(0, hint.a) && s.slice(hint.b) === t.slice(hint.c)) {
    keep(0, 0, hint.a);
    keep(hint.b, hint.c, s.length - hint.b);
    return { map, gaveUp: false };
  }
  let head = 0;
  while (head < s.length && head < t.length && s[head] === t[head]) head++;
  let tail = 0;
  while (tail < s.length - head && tail < t.length - head && s[s.length - 1 - tail] === t[t.length - 1 - tail]) tail++;
  keep(0, 0, head);
  keep(s.length - tail, t.length - tail, tail);
  const runs = matches(s.slice(head, s.length - tail), t.slice(head, t.length - tail));
  for (const [x, y, length] of runs ?? []) {
    if (length >= SHORTEST_RUN) keep(head + x, head + y, length);
  }
  wholeWords(map, s, t);
  return { map, gaveUp: runs === null };
}

/** Where `path` is among the containers, which are in reading order. */
function indexOf(paths: readonly Path[], path: Path): number {
  let low = 0;
  let high = paths.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const order = comparePath(paths[mid] as Path, path);
    if (order === 0) return mid;
    if (order < 0) low = mid + 1; else high = mid - 1;
  }
  return -1;
}

/** Where each span of `before` is in `after`: from its first surviving character to just after its last, or null when none survived. */
export function mapSpans(before: Doc, after: Doc, spans: readonly Span[], hint?: EditHint): (Span | null)[] {
  if (before === after || spans.length === 0) return [...spans];
  const a = before.blocks;
  const b = after.blocks;
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  const shift = b.length - a.length;

  const old = boxes(before, head, a.length - tail);
  const now = boxes(after, head, b.length - tail);
  const oldAt = new Map(old.map((box, i) => [pathKey(box.path), i]));
  const nowOnce = once(now);
  const kept = new Map<number, number>();
  for (const [key, i] of once(old)) {
    const j = nowOnce.get(key);
    if (i >= 0 && j !== undefined && j >= 0) kept.set(i, j);
  }
  // A document that was read again has all new objects: a text that is there once before and once after is the same container.
  const texts = (list: readonly Box[], skip: ReadonlySet<number>): Map<string, number> => {
    const seen = new Map<string, number>();
    list.forEach((box, i) => { if (!skip.has(i) && box.text !== "") seen.set(box.text, seen.has(box.text) ? -1 : i); });
    return seen;
  };
  const nowTexts = texts(now, new Set(kept.values()));
  for (const [text, i] of texts(old, new Set(kept.keys()))) {
    const j = nowTexts.get(text);
    if (i >= 0 && j !== undefined && j >= 0) kept.set(i, j);
  }
  const s = flat(old, new Set(kept.keys()));
  const t = flat(now, new Set(kept.values()));

  let edit: { a: number; b: number; c: number } | undefined;
  if (hint) {
    const index = (list: readonly Box[], side: typeof s, pos: Pos): number | undefined => {
      const i = list.findIndex((box) => pathKey(box.path) === pathKey(pos.path));
      const start = side.starts.get(i);
      return start === undefined ? undefined : start + pos.offset;
    };
    const anchor = index(old, s, hint.selection.anchor);
    const focus = index(old, s, hint.selection.focus);
    const c = index(now, t, hint.caret);
    if (anchor !== undefined && focus !== undefined && c !== undefined) edit = { a: Math.min(anchor, focus, c), b: Math.max(anchor, focus), c };
  }
  let { map, gaveUp } = align(s.text, t.text, edit);
  // Many small changes spread over many containers (every row of a long page): compare them one by one.
  if (gaveUp && s.order.length === t.order.length) {
    map = new Int32Array(s.text.length).fill(-1);
    s.order.forEach((i, k) => {
      const from = s.starts.get(i) as number;
      const to = t.starts.get(t.order[k] as number) as number;
      align((old[i] as Box).text, (now[t.order[k] as number] as Box).text).map.forEach((at, o) => { if (at >= 0) map[from + o] = to + at; });
    });
  }

  /** Where the character at `offset` of an old container is now, or null when it is gone. */
  const moved = (path: Path, offset: number): Pos | null => {
    const block = path[0] as number;
    if (block < head) return { path, offset };
    if (block >= a.length - tail) return { path: [block + shift, ...path.slice(1)], offset };
    const i = oldAt.get(pathKey(path)) as number;
    const same = kept.get(i);
    if (same !== undefined) return { path: (now[same] as Box).path, offset };
    const to = map[(s.starts.get(i) as number) + offset] as number;
    if (to < 0) return null;
    let low = 0;
    let high = t.order.length - 1;
    while (low < high) {
      const mid = (low + high + 1) >> 1;
      if ((t.starts.get(t.order[mid] as number) as number) <= to) low = mid; else high = mid - 1;
    }
    const j = t.order[low] as number;
    return { path: (now[j] as Box).path, offset: to - (t.starts.get(j) as number) };
  };

  return spans.map((span) => {
    if ((span.to.path[0] as number) < head) return span;
    const paths = containerPaths(before);
    const first = indexOf(paths, span.from.path);
    const last = indexOf(paths, span.to.path);
    if (first < 0 || last < 0) return null;
    const length = (k: number): number => inlineText(getContent(before, paths[k] as Path)).length;
    let from: Pos | null = null;
    for (let k = first; k <= last && !from; k++) {
      const end = k === last ? span.to.offset : length(k);
      for (let o = k === first ? span.from.offset : 0; o < end && !from; o++) from = moved(paths[k] as Path, o);
    }
    let to: Pos | null = null;
    for (let k = last; k >= first && !to; k--) {
      const start = k === first ? span.from.offset : 0;
      for (let o = (k === last ? span.to.offset : length(k)) - 1; o >= start && !to; o--) {
        const found = moved(paths[k] as Path, o);
        if (found) to = { path: found.path, offset: found.offset + 1 };
      }
    }
    if (!from || !to) return null;
    const order = comparePath(from.path, to.path);
    return order < 0 || (order === 0 && from.offset < to.offset) ? { from, to } : null;
  });
}
