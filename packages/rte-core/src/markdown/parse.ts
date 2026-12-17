// Markdown text to document blocks: the CommonMark core plus the GitHub additions people actually write (tables, task
// items, strikethrough, bare web addresses). Written from the two public specifications, for untrusted input.
//
// What the document model cannot hold, and what is done about it (also in docs/MARKDOWN.md):
//  - A list item holds its text and then children (lists, paragraphs, code, quotes, rules); a heading in an item stays a heading child.
//  - A table cell holds blocks, so a column's alignment is set on the paragraph in each cell.
//  - Raw HTML blocks, and the inline HTML beyond the small safe set, are not interpreted; they stay text. Link reference definitions are used, not kept.
import { NOTE_ID, type Align, type Block, type Inline, type ItemChild, type List, type ListItem, type TableCell } from "../model.ts";
import { noteIds } from "../notes.ts";
import { asChildren } from "../path.ts";
import { NOTE_LABEL, parseInline, refLabel, unescape, type InlineContext, type MarkdownOptions, type NoteState, type Refs } from "./inline.ts";

const MAX_DEPTH = 24;

const leading = (line: string): number => {
  let n = 0;
  while (n < line.length && line.charCodeAt(n) === 32) n++;
  return n;
};
const isBlank = (line: string): boolean => line.trim() === "";

/** Tabs at the start of a line count as spaces up to the next multiple of four. */
function expandTabs(line: string): string {
  if (!line.includes("\t")) return line;
  let col = 0, i = 0, out = "";
  for (; i < line.length; i++) {
    const c = line[i] as string;
    if (c === " ") { out += c; col++; } else if (c === "\t") { const n = 4 - (col % 4); out += " ".repeat(n); col += n; } else break;
  }
  return out + line.slice(i);
}

function isFence(line: string): { ch: string; len: number; indent: number; info: string } | undefined {
  const indent = leading(line);
  if (indent > 3) return undefined;
  const ch = line[indent];
  if (ch !== "`" && ch !== "~") return undefined;
  let len = 0;
  while (line[indent + len] === ch) len++;
  if (len < 3) return undefined;
  const info = line.slice(indent + len);
  if (ch === "`" && info.includes("`")) return undefined;
  return { ch, len, indent, info: info.trim() };
}

function isRule(line: string): boolean {
  const indent = leading(line);
  if (indent > 3) return false;
  const ch = line[indent];
  if (ch !== "*" && ch !== "-" && ch !== "_") return false;
  let count = 0;
  for (let i = indent; i < line.length; i++) {
    const c = line[i];
    if (c === ch) count++;
    else if (c !== " " && c !== "\t") return false;
  }
  return count >= 3;
}

function atx(line: string): { level: 1 | 2 | 3 | 4 | 5 | 6; text: string } | undefined {
  const indent = leading(line);
  if (indent > 3) return undefined;
  let level = 0;
  while (line[indent + level] === "#") level++;
  if (level < 1 || level > 6) return undefined;
  const rest = line.slice(indent + level);
  if (rest !== "" && rest[0] !== " " && rest[0] !== "\t") return undefined;
  let text = rest.trim();
  // A closing run of # is decoration when a space comes before it (or it is the whole text).
  let end = text.length;
  while (end > 0 && text[end - 1] === "#") end--;
  if (end < text.length && (end === 0 || text[end - 1] === " " || text[end - 1] === "\t")) text = text.slice(0, end).trimEnd();
  return { level: level as 1 | 2 | 3 | 4 | 5 | 6, text };
}

interface Marker { type: "ul" | "ol"; char: string; number: number; indent: number; width: number; contentIndent: number; empty: boolean }

function marker(line: string): Marker | undefined {
  const indent = leading(line);
  if (indent > 3) return undefined;
  let p = indent;
  let type: "ul" | "ol";
  let char: string;
  let number = 0;
  const c = line[p];
  if (c === "-" || c === "+" || c === "*") { type = "ul"; char = c; p++; }
  else {
    let d = 0;
    while (p < line.length && line.charCodeAt(p) >= 48 && line.charCodeAt(p) <= 57 && d < 10) { number = number * 10 + (line.charCodeAt(p) - 48); p++; d++; }
    if (d === 0 || d > 9) return undefined;
    const delim = line[p];
    if (delim !== "." && delim !== ")") return undefined;
    type = "ol"; char = delim; p++;
  }
  const width = p - indent;
  const after = line[p];
  if (after !== undefined && after !== " " && after !== "\t") return undefined;
  const rest = line.slice(p);
  const empty = rest.trim() === "";
  const spaces = leading(rest);
  // Five or more spaces after the marker means the item starts with an indented code block: the content begins one space in.
  const gap = empty || spaces > 4 ? 1 : spaces;
  return { type, char, number, indent, width, contentIndent: indent + width + gap, empty };
}

/** True when a line starts something that ends a paragraph. */
function interrupts(line: string, next: string | undefined): boolean {
  if (atx(line) || isFence(line) || isRule(line)) return true;
  if (leading(line) <= 3 && line.trimStart().startsWith(">")) return true;
  const m = marker(line);
  if (m && !m.empty && (m.type === "ul" || m.number === 1)) return true;
  return next !== undefined && tableAt(line, next) !== undefined;
}

function setextLevel(line: string): 1 | 2 | undefined {
  const indent = leading(line);
  if (indent > 3) return undefined;
  const ch = line[indent];
  if (ch !== "=" && ch !== "-") return undefined;
  let i = indent;
  while (line[i] === ch) i++;
  if (line.slice(i).trim() !== "") return undefined;
  return ch === "=" ? 1 : 2;
}

/** Splits a table row into cells at pipes that are not escaped. */
function cellsOf(line: string): string[] {
  let text = line.trim();
  if (text.startsWith("|")) text = text.slice(1);
  if (text.endsWith("|") && !text.endsWith("\\|")) text = text.slice(0, -1);
  const cells: string[] = [];
  let cell = "";
  for (let i = 0; i < text.length; i++) {
    const c = text[i] as string;
    if (c === "\\" && text[i + 1] === "|") { cell += "\\|"; i++; } else if (c === "|") { cells.push(cell.trim()); cell = ""; } else cell += c;
  }
  cells.push(cell.trim());
  return cells;
}

function alignOf(cell: string): Align | undefined | null {
  const t = cell.trim();
  if (t.length === 0) return null;
  const left = t.startsWith(":"), right = t.endsWith(":");
  const dashes = t.slice(left ? 1 : 0, right ? -1 : undefined);
  if (dashes === "" || /[^-]/.test(dashes)) return null;
  return left && right ? "center" : right ? "right" : left ? "left" : undefined;
}

/** A table starts at a header line followed by a delimiter row with the same number of cells. */
function tableAt(header: string, delimiter: string): { head: string[]; aligns: (Align | undefined)[] } | undefined {
  if (!header.includes("|") || !delimiter.includes("-")) return undefined;
  const head = cellsOf(header);
  const marks = cellsOf(delimiter);
  if (head.length !== marks.length || head.length < 1) return undefined;
  const aligns: (Align | undefined)[] = [];
  for (const m of marks) {
    const a = alignOf(m);
    if (a === null) return undefined;
    aligns.push(a);
  }
  if (head.length === 1 && !header.trim().startsWith("|") && !header.trim().endsWith("|")) return undefined;
  return { head, aligns };
}

/** Which fenced code block, if any, the lines fed so far are inside. */
class FenceState {
  open: { ch: string; len: number } | null = null;
  feed(line: string): void {
    const f = isFence(line);
    if (this.open) { if (f && f.ch === this.open.ch && f.len >= this.open.len && f.info === "") this.open = null; } else if (f) this.open = { ch: f.ch, len: f.len };
  }
}

/** Whether a line that does not belong to a container can still continue it: only when the container ends in paragraph text. */
const continuesParagraph = (previous: string | undefined, fence: FenceState): boolean =>
  previous !== undefined && fence.open === null && !isBlank(previous) && !atx(previous) && !isRule(previous) && !setextLevel(previous) && leading(previous) < 4;

/** `[label]: address "title"` on one line. */
function refDef(line: string): { label: string; dest: string } | undefined {
  const indent = leading(line);
  if (indent > 3 || line[indent] !== "[") return undefined;
  let i = indent + 1;
  const from = i;
  while (i < line.length && line[i] !== "]" && line[i] !== "[" && i - from < 1000) { if (line[i] === "\\") i++; i++; }
  if (line[i] !== "]" || line[i + 1] !== ":") return undefined;
  const label = line.slice(from, i);
  if (label.trim() === "") return undefined;
  i += 2;
  while (line[i] === " " || line[i] === "\t") i++;
  let dest: string;
  if (line[i] === "<") {
    const end = line.indexOf(">", i + 1);
    if (end === -1 || /[\s<]/.test(line.slice(i + 1, end))) return undefined;
    dest = line.slice(i + 1, end);
    i = end + 1;
  } else {
    const start = i;
    while (i < line.length && line[i] !== " " && line[i] !== "\t") i++;
    dest = line.slice(start, i);
  }
  if (dest === "") return undefined;
  while (line[i] === " " || line[i] === "\t") i++;
  if (i < line.length) {
    const open = line[i];
    const close = open === "(" ? ")" : open;
    if ((open !== '"' && open !== "'" && open !== "(") || line[i - 1] === undefined || i === 0 || (line[i - 1] !== " " && line[i - 1] !== "\t")) return undefined;
    const end = line.lastIndexOf(close as string);
    if (end <= i || line.slice(end + 1).trim() !== "") return undefined;
  }
  return { label, dest: unescape(dest) };
}

/** Every link reference definition in the text, wherever it sits (outside code fences), for links that use one before it appears. */
function collectRefs(lines: readonly string[]): { refs: Refs; keys: Map<string, string> } {
  const refs = new Map<string, { dest: string }>();
  const keys = new Map<string, string>();
  const taken = new Set<string>();
  const fence = new FenceState();
  let inParagraph = false;
  for (const raw of lines) {
    let line = raw;
    for (;;) {
      const quoted = leading(line) <= 3 && line.trimStart().startsWith(">");
      if (!quoted) break;
      line = line.trimStart().slice(1);
      if (line.startsWith(" ")) line = line.slice(1);
    }
    fence.feed(line);
    if (fence.open) { inParagraph = false; continue; }
    // A definition cannot interrupt a paragraph: it counts only where a paragraph would start.
    const note = inParagraph || quotedLine(raw) ? undefined : noteDef(line);
    if (note) {
      const key = refLabel(note.label);
      if (!keys.has(key)) keys.set(key, noteIdFor(note.label, taken));
      inParagraph = false;
      continue;
    }
    const def: { label: string; dest: string } | undefined = inParagraph ? undefined : refDef(line);
    if (def) { const key = refLabel(def.label); if (!refs.has(key)) refs.set(key, { dest: def.dest }); }
    inParagraph = !def && continuesParagraph(line, fence);
  }
  return { refs, keys };
}

const quotedLine = (line: string): boolean => leading(line) <= 3 && line.trimStart().startsWith(">");

/** `[^label]: text` (the label letters, digits, `_`, `.` and `-`), with what follows the colon. */
function noteDef(line: string): { label: string; rest: string } | undefined {
  const m = /^ {0,3}\[\^([^\]\s[]{1,64})\]:[ \t]*(.*)$/.exec(line);
  return m && NOTE_LABEL.test(m[1] as string) ? { label: m[1] as string, rest: m[2] as string } : undefined;
}

/** An id for a label that the model accepts and no other label has; it is added to `used`, the ids given so far (a set, not a search of them all: a document can have thousands). */
function noteIdFor(label: string, used: Set<string>): string {
  const base = label.replace(/[^\w-]/g, "").slice(0, 32);
  for (let n = 0; ; n++) {
    const id = base !== "" && n === 0 ? base : `n${used.size + n + 1}`;
    if (NOTE_ID.test(id) && !used.has(id)) return used.add(id) && id;
  }
}

function paragraph(text: string, options: InlineContext, align?: Align): Block | undefined {
  const content = parseInline(text.trim(), options);
  if (content.length === 0) return undefined;
  return { type: "p", content, ...(align ? { align } : {}) };
}

function listItem(lines: string[], depth: number, options: InlineContext): ListItem {
  let checked: boolean | undefined;
  const first = lines[0] ?? "";
  const task = /^\[([ xX])\](?:[ \t]|$)/.exec(first);
  if (task) {
    checked = task[1] !== " ";
    lines = [first.slice(task[0].length), ...lines.slice(1)];
  }
  return { ...itemOf(parseBlocks(lines, depth + 1, options)), ...(checked !== undefined ? { checked } : {}) };
}

function itemOf(blocks: readonly Block[]): ListItem {
  // The item's text is its first paragraph, and any paragraphs that follow it directly are breaks inside that text. Everything after
  // the first block that is not a paragraph is a child, in order (a paragraph after such a block is a child paragraph).
  let content: Inline[] = [];
  const children: ItemChild[] = [];
  let leading = true;
  blocks.forEach((b, i) => {
    if (leading && b.type === "p" && (i === 0 || content.length > 0)) {
      content = i === 0 ? [...b.content] : [...content, { type: "br", paragraph: true }, ...b.content];
      return;
    }
    leading = false;
    children.push(...asChildren([b]));
  });
  return { content, children };
}

function parseList(lines: string[], start: number, depth: number, options: InlineContext): { list: List; next: number } {
  const first = marker(lines[start] as string) as Marker;
  const items: ListItem[] = [];
  let i = start;
  while (i < lines.length) {
    const m = marker(lines[i] as string);
    if (!m || m.type !== first.type || m.char !== first.char) break;
    if (isRule(lines[i] as string)) break;
    const body: string[] = [(lines[i] as string).slice(m.contentIndent < (lines[i] as string).length ? m.contentIndent : (lines[i] as string).length)];
    if (m.empty) body[0] = "";
    i++;
    let blanks = 0;
    const fenced = new FenceState();
    fenced.feed(body[0] ?? "");
    while (i < lines.length) {
      const line = lines[i] as string;
      if (isBlank(line)) { blanks++; i++; continue; }
      const ind = leading(line);
      if (ind >= m.contentIndent) {
        for (let b = 0; b < blanks; b++) body.push("");
        blanks = 0;
        body.push(line.slice(m.contentIndent));
        fenced.feed(line.slice(m.contentIndent));
        i++;
        continue;
      }
      // A line that is less indented: the next item, a lazy continuation of the item's paragraph, or the end of the list.
      if (blanks === 0 && !marker(line) && !interrupts(line, lines[i + 1]) && continuesParagraph(body[body.length - 1], fenced)) {
        body.push(line.trimStart());
        i++;
        continue;
      }
      break;
    }
    items.push(listItem(body, depth, options));
    // Blank lines before something that is not the next item end the list.
    const nextMarker = i < lines.length ? marker(lines[i] as string) : undefined;
    if (!nextMarker || nextMarker.type !== first.type || nextMarker.char !== first.char) break;
  }
  const list: List = { type: first.type, items, ...(first.type === "ol" && first.number !== 1 ? { start: first.number } : {}) };
  return { list, next: i };
}

function parseBlocks(lines: readonly string[], depth: number, options: InlineContext): Block[] {
  const out: Block[] = [];
  if (depth >= Math.min(MAX_DEPTH, options.maxDepth ?? MAX_DEPTH)) {
    const p = paragraph(lines.join("\n"), options);
    return p ? [p] : [];
  }
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] as string;
    if (isBlank(line)) { i++; continue; }

    const fence = isFence(line);
    if (fence) {
      const body: string[] = [];
      i++;
      while (i < lines.length) {
        const l = lines[i] as string;
        const close = isFence(l);
        if (close && close.ch === fence.ch && close.len >= fence.len && close.info === "") { i++; break; }
        body.push(l.slice(Math.min(leading(l), fence.indent)));
        i++;
      }
      const lang = /^[a-z0-9+#.-]{1,32}/i.exec(fence.info)?.[0].toLowerCase();
      out.push({ type: "pre", text: body.join("\n"), ...(lang ? { lang } : {}) });
      continue;
    }

    const heading = atx(line);
    if (heading) {
      const content = parseInline(heading.text, options);
      out.push({ type: "h", level: heading.level, content });
      i++;
      continue;
    }
    if (isRule(line)) { out.push({ type: "hr" }); i++; continue; }

    if (leading(line) <= 3 && line.trimStart().startsWith(">")) {
      const inner: string[] = [];
      const fenced = new FenceState();
      while (i < lines.length) {
        const l = lines[i] as string;
        if (leading(l) <= 3 && l.trimStart().startsWith(">")) {
          const t = l.trimStart().slice(1);
          const content = t.startsWith(" ") ? t.slice(1) : t;
          inner.push(content);
          fenced.feed(content);
          i++;
        } else if (!isBlank(l) && !interrupts(l, lines[i + 1]) && continuesParagraph(inner[inner.length - 1], fenced)) {
          inner.push(l.trimStart());
          i++;
        } else break;
      }
      // A quote with nothing in it (only a definition, or a bare ">") is not kept: the model has no empty quote.
      const quoted = parseBlocks(inner, depth + 1, options);
      if (quoted.length > 0) out.push({ type: "quote", blocks: quoted });
      continue;
    }

    const m = marker(line);
    if (m) {
      const { list, next } = parseList(lines as string[], i, depth, options);
      out.push(list);
      i = next;
      continue;
    }

    const table = i + 1 < lines.length ? tableAt(line, lines[i + 1] as string) : undefined;
    if (table) {
      const cell = (text: string, header: boolean, col: number): TableCell => {
        const p = paragraph(text, options, table.aligns[col]);
        return { header, colspan: 1, rowspan: 1, blocks: p ? [p] : [{ type: "p", content: [] }] };
      };
      const rows: TableCell[][] = [table.head.map((t, c) => cell(t, true, c))];
      i += 2;
      while (i < lines.length && !isBlank(lines[i] as string) && !interrupts(lines[i] as string, undefined)) {
        const cells = cellsOf(lines[i] as string);
        rows.push(table.head.map((_, c) => cell(cells[c] ?? "", false, c)));
        i++;
      }
      out.push({ type: "table", rows });
      continue;
    }

    const note = options.notes ? noteDef(line) : undefined;
    const key = note ? refLabel(note.label) : "";
    if (note && options.notes?.keys.has(key)) {
      // A footnote's text: the rest of its line, then the lines indented four spaces (with blank lines between), then lazy lines.
      const body = [note.rest];
      const fenced = new FenceState();
      fenced.feed(note.rest);
      i++;
      while (i < lines.length) {
        const l = lines[i] as string;
        if (isBlank(l)) {
          let j = i;
          while (j < lines.length && isBlank(lines[j] as string)) j++;
          if (j >= lines.length || leading(lines[j] as string) < 4) break;
          for (; i < j; i++) body.push("");
          continue;
        }
        if (leading(l) >= 4) { body.push(l.slice(4)); fenced.feed(l.slice(4)); i++; continue; }
        if (!noteDef(l) && !interrupts(l, lines[i + 1]) && continuesParagraph(body[body.length - 1], fenced)) { body.push(l.trimStart()); i++; continue; }
        break;
      }
      if (!options.notes.items.has(key)) options.notes.items.set(key, itemOf(parseBlocks(body, depth + 1, { ...options, notes: undefined })));
      continue;
    }
    if (leading(line) < 4 && refDef(line)) { i++; continue; }

    if (leading(line) >= 4) {
      const body: string[] = [];
      while (i < lines.length && (isBlank(lines[i] as string) || leading(lines[i] as string) >= 4)) { body.push((lines[i] as string).slice(Math.min(4, leading(lines[i] as string)))); i++; }
      while (body.length > 0 && isBlank(body[body.length - 1] as string)) body.pop();
      out.push({ type: "pre", text: body.join("\n") });
      continue;
    }

    // A paragraph, or a setext heading when an underline follows its lines.
    const text: string[] = [line];
    i++;
    let level: 1 | 2 | undefined;
    while (i < lines.length) {
      const l = lines[i] as string;
      level = setextLevel(l);
      if (level) { i++; break; }
      if (isBlank(l) || interrupts(l, lines[i + 1])) break;
      text.push(l);
      i++;
    }
    if (level) {
      out.push({ type: "h", level, content: parseInline(text.map((t) => t.trim()).join("\n"), options) });
    } else {
      const p = paragraph(text.map((t) => t.trimStart()).join("\n"), options);
      if (p) out.push(p);
    }
  }
  return out;
}

/** Reads Markdown into blocks ready to insert. Never throws; anything it does not understand stays text. */
export function parseMarkdown(source: string, options: MarkdownOptions = {}): Block[] {
  const text = source.replace(/\r\n?|\u2028|\u2029/g, "\n").replace(/\0/g, "�");
  const lines = text.split("\n").map(expandTabs);
  const { refs, keys } = collectRefs(lines);
  const used = new Map<string, string>();
  const items = new Map<string, ListItem>();
  const count = new Map<string, number>();
  const notes: NoteState = {
    keys, items, used,
    // The first reference to a label has the label's id; a second gets an id of its own, with the same note text.
    use(key) {
      const base = keys.get(key);
      if (base === undefined) return undefined;
      const n = (count.get(key) ?? 0) + 1;
      count.set(key, n);
      const id = n === 1 ? base : `${base.slice(0, 34)}-${n}`;
      used.set(id, key);
      return id;
    },
  };
  const blocks = parseBlocks(lines, 0, { ...options, refs, notes: keys.size > 0 ? notes : undefined });
  if (used.size === 0) return blocks;
  const order = noteIds({ blocks });
  return [...blocks, { type: "ol", notes: true, items: order.map((id): ListItem => ({ ...(items.get(used.get(id) as string) ?? { content: [], children: [] }), id })) }];
}
