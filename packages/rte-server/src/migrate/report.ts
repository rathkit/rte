// What the editor would do to a piece of stored HTML, as a report: what was in it, what the content policy takes out, and whether any
// text would be lost. Nothing is written. The report compares what is in the markup before and after the editor reads it, so it needs
// nothing from the editor beyond the reader (`@rathkit/rte-core/html`) and the clean-up in `@rathkit/rte-server/clean`.
import { CONTENT_PROFILES, parseStyle, type ContentOptions, type ContentProfile } from "@rathkit/rte-core";
import { parseHtml, type HNode } from "@rathkit/rte-core/html";
import { cleanHtml } from "../clean/index.ts";

/** What a piece of markup holds, counted by name. */
export interface Inventory {
  /** Elements by tag name: `p`, `font`, `script`. Equivalent tags are counted under one name (`b` and `strong` are both `strong`). */
  readonly elements: Readonly<Record<string, number>>;
  /** Attributes by `tag[name]`: `a[href]`, `p[align]`. */
  readonly attributes: Readonly<Record<string, number>>;
  /** Style properties by name: `color`, `position`. */
  readonly styles: Readonly<Record<string, number>>;
  /** Link addresses by what they point to: a scheme (`https`, `javascript`), `relative` or `fragment`. */
  readonly links: Readonly<Record<string, number>>;
  /** Image addresses by what they point to: a scheme (`https`, `data`), or `relative`. */
  readonly images: Readonly<Record<string, number>>;
  /** The words of the text, in order, with whitespace collapsed. Script and style text is not text. */
  readonly words: readonly string[];
}

/** Names that count as one thing, because the editor writes one of them for the other. */
const SAME: Readonly<Record<string, string>> = {
  b: "strong", i: "em", cite: "em", dfn: "em", var: "em", strike: "s", del: "s", ins: "u", tt: "code", kbd: "code", samp: "code",
};
/** Elements whose content is not text a reader sees. */
const NOT_TEXT: ReadonlySet<string> = new Set(["script", "style", "template", "noscript", "title", "textarea", "head"]);

/** Presentation attributes the editor reads as the style they stand for, so they are counted as that style. */
const LEGACY: Readonly<Record<string, string>> = {
  "*[align]": "text-align", "*[bgcolor]": "background-color", "font[color]": "color", "font[face]": "font-family", "font[size]": "font-size",
};

/** A style the editor keeps as bold, italic, underline or strike-through is counted as that element, which is how it is written back. */
function markOf(property: string, setting: string): string | undefined {
  const value = setting.toLowerCase();
  if (property === "font-weight") return value === "bold" || value === "bolder" || /^[6-9]00$/.test(value) ? "strong" : undefined;
  if (property === "font-style") return value === "italic" || value === "oblique" ? "em" : undefined;
  if (property === "text-decoration" || property === "text-decoration-line") return value.includes("underline") ? "u" : value.includes("line-through") ? "s" : undefined;
  return undefined;
}

const bump = (table: Record<string, number>, key: string): void => {
  table[key] = (table[key] ?? 0) + 1;
};

/** What an address points to: its scheme, `fragment` for `#...`, `relative` for the rest. Spaces and control characters do not hide a scheme. */
export function addressKind(address: string): string {
  const plain = address.replace(/[\u0000-\u0020\u007f-\u009f]/g, "");
  if (plain === "") return "empty";
  if (plain.startsWith("#")) return "fragment";
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(plain)?.[1];
  return scheme ? scheme.toLowerCase() : "relative";
}

/** Counts what is in the markup, as the editor's reader sees it. */
export function inventory(html: string): Inventory {
  const elements: Record<string, number> = {};
  const attributes: Record<string, number> = {};
  const styles: Record<string, number> = {};
  const links: Record<string, number> = {};
  const images: Record<string, number> = {};
  const words: string[] = [];
  const text: string[] = [];
  const walk = (nodes: readonly HNode[], visible: boolean): void => {
    for (const node of nodes) {
      if (node.type === "text") {
        if (visible) text.push(node.text);
        continue;
      }
      const tag = SAME[node.tag] ?? node.tag;
      bump(elements, tag);
      for (const [name, value] of Object.entries(node.attrs)) {
        const style = LEGACY[`${node.tag === "font" ? "font" : "*"}[${name}]`];
        if (style) bump(styles, style);
        else bump(attributes, `${tag}[${name}]`);
        if (name === "style") {
          for (const [property, setting] of parseStyle(value)) {
            const mark = markOf(property, setting);
            if (mark) bump(elements, mark);
            else bump(styles, property);
          }
        } else if (name === "href" && node.tag === "a") bump(links, addressKind(value));
        else if (name === "src" && node.tag === "img") bump(images, addressKind(value));
      }
      // A word at the edge of an element stays a word of its own: `a<b>b</b>` is one word, `a</p><p>b` is two.
      const inline = !/^(p|div|br|li|ul|ol|table|tr|td|th|h[1-6]|blockquote|pre|hr|section|article|figure|details|summary)$/.test(node.tag);
      if (!inline) text.push(" ");
      walk(node.children, visible && !NOT_TEXT.has(node.tag));
      if (!inline) text.push(" ");
    }
  };
  walk(parseHtml(html), true);
  for (const word of text.join("").replace(/[\u00a0\s]+/g, " ").trim().split(" ")) if (word !== "") words.push(word);
  return { elements, attributes, styles, links, images, words };
}

/** What is in the first table and not in the second, by name: the count it falls short by. */
function gone(before: Readonly<Record<string, number>>, after: Readonly<Record<string, number>>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [name, count] of Object.entries(before)) {
    const left = count - (after[name] ?? 0);
    if (left > 0) out[name] = left;
  }
  return out;
}

/** The words the first list has more of than the second, each once, in the order they first appear. */
function lostWords(before: readonly string[], after: readonly string[]): string[] {
  const kept = new Map<string, number>();
  for (const word of after) kept.set(word, (kept.get(word) ?? 0) + 1);
  const lost: string[] = [];
  for (const word of before) {
    const left = kept.get(word) ?? 0;
    if (left > 0) kept.set(word, left - 1);
    else lost.push(word);
  }
  return lost;
}

/** What reading a piece of HTML with a content profile takes out. Every table maps a name to how many of it are gone. */
export interface HtmlReport {
  readonly profile: ContentProfile;
  /** The HTML as the editor writes it. Not what to store when `error` is set. */
  readonly output: string;
  /** The markup could not be read as a whole (over the profile's length limit, or the reader failed): `output` is an empty document and nothing should be written. */
  readonly error: string | undefined;
  /** The output is not the input, byte for byte. Most stored HTML is changed by being written the editor's way. */
  readonly changed: boolean;
  /** Elements that are not in the output. Their text stays, unless `lostWords` says otherwise. */
  readonly elements: Readonly<Record<string, number>>;
  readonly attributes: Readonly<Record<string, number>>;
  readonly styles: Readonly<Record<string, number>>;
  readonly links: Readonly<Record<string, number>>;
  readonly images: Readonly<Record<string, number>>;
  /** Words that were in the input and are not in the output: text that would be lost. At most the first 20. */
  readonly lostWords: readonly string[];
  /** How many words are lost in all. */
  readonly lostWordCount: number;
  /** Nothing is gone: no element, attribute, style, link, image or word. */
  readonly lossless: boolean;
}

/** Options for `inspectHtml`. */
export interface InspectOptions {
  /** The content profile and single choices, as given to the editor. Default the `standard` profile. */
  readonly content?: ContentOptions;
  /** Keep SVG images, cleaned. Default true. */
  readonly svg?: boolean;
}

/** Reads the HTML as the editor would load it and reports what that takes out. Nothing is written. */
export function inspectHtml(html: string, options: InspectOptions = {}): HtmlReport {
  const warnings: string[] = [];
  const profile = options.content?.profile ?? "standard";
  const output = cleanHtml(html, { ...(options.content ? { content: options.content } : {}), ...(options.svg === undefined ? {} : { svg: options.svg }), onWarning: (message) => warnings.push(message) });
  const error = warnings.find((message) => /^Markup /.test(message));
  const before = inventory(html);
  const after = inventory(output);
  const words = lostWords(before.words, after.words);
  const table = {
    elements: gone(before.elements, after.elements),
    attributes: gone(before.attributes, after.attributes),
    styles: gone(before.styles, after.styles),
    links: gone(before.links, after.links),
    images: gone(before.images, after.images),
  };
  return {
    profile,
    output,
    error,
    changed: output !== html.trim(),
    ...table,
    lostWords: words.slice(0, 20),
    lostWordCount: words.length,
    lossless: words.length === 0 && Object.values(table).every((t) => Object.keys(t).length === 0),
  };
}

/** The report for each profile, to choose one: what the strictest takes out is a superset of what the loosest does. */
export function compareProfiles(html: string, options: Omit<InspectOptions, "content"> = {}): Readonly<Record<ContentProfile, HtmlReport>> {
  const out = {} as Record<ContentProfile, HtmlReport>;
  for (const profile of Object.keys(CONTENT_PROFILES) as ContentProfile[]) out[profile] = inspectHtml(html, { ...options, content: { profile } });
  return out;
}
