// The document model. Plain data with no DOM types, so it runs the same in a browser, in Node and on a server.
// Values are treated as immutable: transforms build new values instead of editing old ones.

/**
 * Formatting on a run of text: bold, italic, underline, strike, code, superscript, subscript, highlight, a link, a color, a
 * background, a class, or a font family or size.
 */
export type Mark =
  | { readonly type: "bold" | "italic" | "underline" | "strike" | "code" | "sup" | "sub" | "highlight" }
  | {
    readonly type: "link"; readonly href: string; /** Opens in a new tab (written with `rel="noopener noreferrer"`). */ readonly newTab?: boolean;
    /** Words a browser shows as a tip over the link. */ readonly title?: string;
    /** Link types (`rel`), space separated, from `LINK_REL`. `noopener noreferrer` are written for a new tab, and never stored. */ readonly rel?: string;
  }
  /** `class`: a named inline style, one class name from the host's list (the presets plugin), written as `<span class>`. */
  | { readonly type: "color" | "background" | "class"; readonly value: string }
  /** `fontFamily` and `fontSize`: a value from the host's list (the fonts plugin), written as `<span style="font-family">` and `font-size`. */
  | { readonly type: "fontFamily" | "fontSize"; readonly value: string };

/** The name of a kind of mark: `bold`, `link` and the rest. */
export type MarkType = Mark["type"];

/** A piece of text and the marks on it. */
export interface TextRun {
  readonly type: "text";
  readonly text: string;
  readonly marks: readonly Mark[];
}
/** A line break inside a block (`<br>`), or, in a list item, the break between two paragraphs of the item. */
export interface LineBreak {
  readonly type: "br";
  /** In a list item: a break between two paragraphs of the item, written as `</p><p>`, not as `<br>`. */
  readonly paragraph?: true;
}
/** An image: its address, its description and size, and how it sits among text. */
export interface Image {
  readonly type: "image";
  readonly src: string;
  readonly alt?: string;
  readonly width?: number;
  readonly height?: number;
  /** How the image sits among text: floated to one side with text wrapping round it, or on a line of its own in the middle. Absent: in the line. */
  readonly align?: ImageAlign;
  /** A caption. Written (as a figure) only for an image alone in its paragraph. */
  readonly caption?: string;
}
/** How an image sits among text: floated left or right with the text wrapping round it, or on a line of its own in the middle. */
export type ImageAlign = "left" | "right" | "center";
/**
 * A footnote reference: one character in the text, shown as the note's number. The note itself is an item of the document's notes
 * list (`List.notes`) with the same `id`. Numbers are never stored: they come from the order of the references.
 */
export interface Note {
  readonly type: "note";
  readonly id: string;
}
/** What the content of a block is made of: a run of text, a line break, an image or a footnote reference. */
export type Inline = TextRun | LineBreak | Image | Note;
/** The link types (`rel`) a link may carry. Others are dropped when read (`noopener noreferrer` too: they are written for a new tab). */
export const LINK_REL = /^(nofollow|sponsored|ugc|external)$/;
/**
 * What the id of a paragraph or heading (its anchor) may be: a letter, then letters, digits, `-` and `_`. Ids that start like the
 * footnotes' own (`fn-`, `fnref-`) are not allowed. Anything else is dropped when read, so an id is always safe in an attribute.
 */
export const ANCHOR_ID = /^(?!fn-|fnref-)[A-Za-z][\w-]{0,79}$/;
/** What an id of a note may be. Anything else is replaced when read, so an id is always safe in an attribute. */
export const NOTE_ID = /^[A-Za-z0-9_-]{1,40}$/;

/** How a block's text lines up: left, centered, right or justified. */
export type Align = "left" | "center" | "right" | "justify";
/** The most a block can be indented, in steps. */
export const MAX_INDENT = 8;
/** Which way a block reads. Absent means it follows its surroundings. */
export type Direction = "ltr" | "rtl";

/** A paragraph: inline content, with an optional anchor, alignment, direction and indent. */
export interface Paragraph {
  readonly type: "p";
  readonly content: readonly Inline[];
  /** The block's anchor: a link to `#id` leads here. See `ANCHOR_ID`. */
  readonly id?: string;
  readonly align?: Align;
  readonly dir?: Direction;
  /** How far the block is moved in from its start edge: whole steps of 2em, 1 to 8. Absent means not at all. */
  readonly indent?: number;
  /** A named block style: one class name from the host's list (the presets plugin). Absent: none. */
  readonly class?: string;
}
/** A heading of level 1 to 6, with its inline content, its anchor, its alignment and its direction. */
export interface Heading {
  readonly type: "h";
  readonly level: 1 | 2 | 3 | 4 | 5 | 6;
  readonly content: readonly Inline[];
  /** The heading's anchor: a link to `#id` leads here. See `ANCHOR_ID`. */
  readonly id?: string;
  readonly align?: Align;
  readonly dir?: Direction;
  /** How far the block is moved in from its start edge: whole steps of 2em, 1 to 8. Absent means not at all. */
  readonly indent?: number;
  /** A named block style: one class name from the host's list (the presets plugin). Absent: none. */
  readonly class?: string;
}
/** One item of a list: its own inline content, and what follows it (nested lists, paragraphs, headings and the like). */
export interface ListItem {
  readonly content: readonly Inline[];
  /**
   * What follows the item's own text, in order: nested lists, and also paragraphs, headings, code, quotes and rules. A paragraph
   * that follows the text with nothing between is not a child but a paragraph break inside `content` (`br` with `paragraph`);
   * a paragraph is a child only after another child (text, code, then more text).
   */
  readonly children: readonly ItemChild[];
  /** Present when the item is a task: whether it is done. Absent for an ordinary item. */
  readonly checked?: boolean;
  /** In a notes list: the id of the reference this note belongs to. */
  readonly id?: string;
  /**
   * Set on an item that has no text and holds only a nested list, and shows no marker of its own: the nested list sits under it
   * without a bullet or number above it. Without this an item with no text still shows its marker. Ignored once the item has text.
   */
  readonly bare?: true;
}
/** What a list item may hold besides its own text. Tables and definition lists are not allowed in an item. */
export type ItemChild = List | Paragraph | Heading | CodeBlock | Quote | Rule;
/** A bulleted (`ul`) or numbered (`ol`) list of items, or the document's list of footnotes. */
export interface List {
  readonly type: "ul" | "ol";
  readonly start?: number;
  /** A CSS list-style-type keyword such as `circle` or `lower-alpha`. Absent means the default for the depth. */
  readonly style?: string;
  /** The footnotes of the document: a numbered list whose items are the notes, kept in the order of their references. */
  readonly notes?: true;
  readonly items: readonly ListItem[];
  /** A named block style: one class name from the host's list (the presets plugin). Absent: none. */
  readonly class?: string;
}
/** The marker a list has when it names none: numbers for an ordered list, and a bullet by depth for the rest. */
export const DEFAULT_MARKER = (type: "ul" | "ol", depth: number): string => (type === "ol" ? "decimal" : (["disc", "circle", "square"] as const)[Math.min(depth, 2)] as string);
/** One term or detail of a definition list, with its inline content. */
export interface DefinitionEntry {
  /** A term (`dt`) or the detail that describes it (`dd`). */
  readonly kind: "term" | "detail";
  readonly content: readonly Inline[];
}
/** A definition list: terms and the details that describe them, in order. */
export interface DefinitionList {
  readonly type: "dl";
  readonly entries: readonly DefinitionEntry[];
}
/** A line round all four sides of a cell. */
export interface CellBorder {
  readonly style: "solid" | "dashed" | "dotted";
  /** In pixels, 1 to 8. */
  readonly width: number;
  readonly color: string;
}
/** One cell of a table: its blocks, the columns and rows it spans, whether it is a header, and its background, border and alignment. */
export interface TableCell {
  readonly header: boolean;
  readonly colspan: number;
  readonly rowspan: number;
  readonly blocks: readonly Block[];
  /** The color behind the cell. */
  readonly background?: string;
  /**
   * The line round all four sides: a line, or null for explicitly none (which hides the lines a stylesheet would draw). Absent means
   * not said. Where the sides differ, `borders` says which have a line instead and this is absent.
   */
  readonly border?: CellBorder | null;
  readonly borders?: { readonly top?: CellBorder | null; readonly right?: CellBorder | null; readonly bottom?: CellBorder | null; readonly left?: CellBorder | null };
  /** Where the content sits from top to bottom. Absent: as the stylesheet says. Left and right are the alignment of the paragraphs in the cell. */
  readonly valign?: "top" | "middle" | "bottom";
}
/** A table: rows of cells, with optional column widths, a caption and a header row and column. */
export interface Table {
  readonly type: "table";
  readonly rows: readonly (readonly TableCell[])[];
  /** The width of each column of the grid as a CSS length in `px` or `%`, or null for automatic. Absent when every column is automatic. */
  readonly widths?: readonly (string | null)[];
  /** The least height of each row of the grid in `px`, or null for automatic. Absent when every row is automatic. */
  readonly heights?: readonly (string | null)[];
  /** The caption, as plain text: what the table is about, and its name to assistive technology. Written as `<caption>`. */
  readonly caption?: string;
  /** The width of the whole table, in the form `COLUMN_WIDTH` accepts. Absent: as wide as its content needs. */
  readonly width?: string;
  /** Where a table narrower than the page sits. Absent: at the start. */
  readonly align?: "center" | "right";
  /** A named block style: one class name from the host's list (the presets plugin). Absent: none. */
  readonly class?: string;
}

/**
 * The scope of the header cells of a row: in a row of nothing but header cells they head columns (`col`); a header cell among data
 * cells heads its row (`row`). Written as `scope` in the HTML out and drawn in the editor, so assistive technology reads the same in both.
 */
export const headerScope = (row: readonly TableCell[]): "col" | "row" => (row.every((cell) => cell.header) ? "col" : "row");

/** A row height the model accepts: a plain number with `px`. */
export const ROW_HEIGHT = /^\d{1,4}(\.\d{1,2})?px$/;

/** A color the model accepts: hex, a plain name, or rgb()/hsl(). Anything else is not a color. */
export const COLOR_VALUE = /^(#[0-9a-f]{3,8}|[a-z]{3,20}|(?:rgb|hsl)a?\([\d\s.,%/-]+\))$/i;

/** A column width the model accepts: a plain number with `px` or `%`. Anything else is not a width. */
export const COLUMN_WIDTH = /^\d{1,5}(\.\d{1,2})?(px|%)$/;
/** A quote of blocks, or, when it has an open state, a collapsible section (`details`). */
export interface Quote {
  readonly type: "quote";
  readonly blocks: readonly Block[];
  /**
   * Set when the block is a collapsible section (`<details>`) and not a quote: whether it shows its content. Its first block, a
   * paragraph, is the summary that is always shown (`<summary>`); the blocks after it are the content.
   */
  readonly details?: "open" | "closed";
}
/** A block of preformatted code: its text, and optionally its language. */
export interface CodeBlock {
  readonly type: "pre";
  readonly text: string;
  /**
   * The language of the code, as a lowercase name such as `js` or `python` (letters, digits and `+ # . -`, at most 32). Written as
   * `<pre><code class="language-js">`. Absent: no language, written as a plain `<pre>`.
   */
  readonly lang?: string;
}
/** A horizontal rule. */
export interface Rule {
  readonly type: "hr";
}
/**
 * A page or a video from an approved provider, shown in a frame. It sits between paragraphs, at the top level only; it has no text, and
 * the caret is placed before and after it. It holds an address, never markup.
 */
export interface Embed {
  readonly type: "embed";
  /** The address of the player, `https` only. Written only if it still passes the approved providers. */
  readonly src: string;
  /** The frame's accessible name. */
  readonly title: string;
  /** The shape of the frame. Absent: 16:9. */
  readonly ratio?: "16:9" | "4:3" | "1:1";
  /** What the frame shows, as plain text. */
  readonly caption?: string;
}
/** A block of the document: a paragraph, heading, list, definition list, table, quote (or collapsible section), code block, rule or embed. */
export type Block = Paragraph | Heading | List | DefinitionList | Table | Quote | CodeBlock | Rule | Embed;

/** The document: a list of blocks. It is a plain, read-only value, and every edit makes a new one. */
export interface Doc {
  readonly blocks: readonly Block[];
}

/** A document with one empty paragraph. */
export const emptyDoc: Doc = { blocks: [{ type: "p", content: [] }] };

// Marks hold only plain values, so two are the same when they have the same fields with the same values.
const sameMark = (a: Mark, b: Mark): boolean => {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => (a as never)[k] === (b as never)[k]);
};

/** The same marks, in any order (a run never holds two marks of one type). */
export const sameMarks = (a: readonly Mark[], b: readonly Mark[]): boolean =>
  a.length === b.length && a.every((m) => b.some((n) => sameMark(m, n)));

/** Merges neighbouring runs that carry the same marks and drops empty runs. */
export function normalizeInline(content: readonly Inline[]): Inline[] {
  const out: Inline[] = [];
  for (const node of content) {
    if (node.type === "text") {
      if (node.text === "") continue;
      const last = out[out.length - 1];
      if (last?.type === "text" && sameMarks(last.marks, node.marks)) {
        out[out.length - 1] = { type: "text", text: last.text + node.text, marks: last.marks };
        continue;
      }
    }
    out.push(node);
  }
  return out;
}

/** The plain text of inline content. A line break counts as one newline and an image as one object character. */
export function inlineText(content: readonly Inline[]): string {
  let out = "";
  for (const node of content) out += node.type === "text" ? node.text : node.type === "br" ? "\n" : "￼";
  return out;
}

/** The length of inline content in characters; a line break and an image each count as one. */
export const inlineLength = (content: readonly Inline[]): number => inlineText(content).length;

/** A run of text with the marks given, none by default. */
export const text = (value: string, marks: readonly Mark[] = []): TextRun => ({ type: "text", text: value, marks });
