// A page that uses Slate can move to this editor in steps: `compat.mount(host, props)` builds our editor from the props the page gives the Slate and Editable
// components, and the instance answers the calls the page makes with its editor object: `Editor.addMark(instance, "bold", true)`, `ReactEditor.focus(instance)`,
// `HistoryEditor.undo(instance)` take the instance where they took the editor. Every prop, editor member and module function the Slate documentation lists has a row,
// with what it comes to here.
import { classify, defineCompat, words, type EventEntry, type MethodEntry, type OptionEntry, type Surface } from "@rathkit/rte-compat-core";
import { documented } from "./documented.ts";

type Node = { type?: string; text?: string; children?: Node[]; url?: string; [mark: string]: unknown };

/** HTML for a Slate value made of the usual elements (paragraphs, headings, quotes, lists, links) and the bold, italic, underline, strike and code marks. */
export function htmlFromNodes(nodes: readonly Node[]): string {
  const one = (node: Node): string => {
    if (typeof node.text === "string") {
      let html = escapeText(node.text);
      for (const [mark, tag] of [["code", "code"], ["bold", "strong"], ["italic", "em"], ["underline", "u"], ["strikethrough", "s"]] as const) if (node[mark]) html = `<${tag}>${html}</${tag}>`;
      return html;
    }
    const inner = (node.children ?? []).map(one).join("");
    if (node.type === "link" && typeof node.url === "string") return `<a href="${escapeText(node.url).replace(/"/g, "&quot;")}">${inner}</a>`;
    const tag = BLOCKS[node.type ?? "paragraph"] ?? "p";
    return `<${tag}>${inner}</${tag}>`;
  };
  return nodes.map(one).join("");
}

const escapeText = (text: string): string => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const BLOCKS: Record<string, string> = { paragraph: "p", "heading-one": "h1", "heading-two": "h2", "heading-three": "h3", "block-quote": "blockquote", "bulleted-list": "ul", "numbered-list": "ol", "list-item": "li", code: "pre" };

const mark = (on: boolean) => (s: Surface, _editor: unknown, key: string): void => {
  const id = MARKS[key];
  if (!id) throw new Error(`Slate mark "${key}" has no counterpart here: use bold, italic, underline, strikethrough or code.`);
  if (Boolean(s.state(id)?.active) !== on) s.run(id);
};

const run = (command: string, argument?: unknown): ((s: Surface) => void) => (s) => { s.run(command, argument); };
const MARKS: Record<string, string> = { bold: "format.bold", italic: "format.italic", underline: "format.underline", strikethrough: "format.strike", strike: "format.strike", code: "format.code" };

// The table is built inside one function, so a page that imports the package without using `compat` carries none of it.
function build() {
  /** A Slate value for what the editor holds: a paragraph per line of text (the marks and elements are not rebuilt). */
  const valueOf = (surface: Surface): Node[] => surface.text().split("\n").filter((line, i, all) => line !== "" || i < all.length - 1).map((text) => ({ type: "paragraph", children: [{ text }] }));

  const explicitOptions: OptionEntry[] = [
    ["value", "approximated", "The starting document, for paragraphs, headings, quotes, lists and links with the bold, italic, underline, strikethrough and code marks; other elements become paragraphs.", (v, p) => { if (Array.isArray(v)) p.html = htmlFromNodes(v as Node[]); }],
    ["placeholder", "mapped", "The hint shown while the editor is empty.", (v, p) => { p.placeholder = String(v); }],
    ["readOnly", "mapped", "Makes the editor read-only.", (v, p) => { p.readOnly = Boolean(v); }],
    ["onChange", "approximated", "Called after each edit with a value of one paragraph per line (the marks and elements are not rebuilt).", (v, p) => { if (typeof v === "function") (p.on.onChange ??= []).push(v as never); }],
    ["onValueChange", "approximated", "Same as the change callback.", (v, p) => { if (typeof v === "function") (p.on.onValueChange ??= []).push(v as never); }],
  ];

  const options: OptionEntry[] = [
    ...explicitOptions,
    ...classify(words(documented.options), explicitOptions.map((r) => r[0]), [
      [/^(decorate|renderElement|renderLeaf|renderText|renderPlaceholder|onDOMBeforeInput|scrollSelectionIntoView)$/, "refused", "Hooks into Slate's own rendering and input. Style the content's HTML elements with CSS, and add behavior with a plugin."],
      [/^(editor|children)$/, "ignored", "The editor object is the instance this package returns; the component's children are not used."],
      [/./, "ignored", "Accepted, with no effect here (style, role and the tag belong to the host element)."],
    ]),
  ];

  const explicitMethods: MethodEntry[] = [
    ["editor.insertText", "mapped", "Types the text at the caret.", (s, text: string) => { s.run("text.insert", { text }); }],
    ["editor.insertBreak", "mapped", "Splits the block, as Return does.", run("text.insert", { text: "\n" })],
    ["editor.addMark", "approximated", "Turns bold, italic, underline, strikethrough or code on.", (s, key: string) => mark(true)(s, null, key)],
    ["editor.removeMark", "approximated", "Turns bold, italic, underline, strikethrough or code off.", (s, key: string) => mark(false)(s, null, key)],
    ["Editor.addMark", "approximated", "Turns bold, italic, underline, strikethrough or code on (the first argument, the editor, is not used).", (s, e: unknown, key: string) => mark(true)(s, e, key)],
    ["Editor.removeMark", "approximated", "Turns bold, italic, underline, strikethrough or code off.", (s, e: unknown, key: string) => mark(false)(s, e, key)],
    ["Editor.insertText", "mapped", "Types the text at the caret.", (s, _e: unknown, text: string) => { s.run("text.insert", { text }); }],
    ["Editor.insertBreak", "mapped", "Splits the block, as Return does.", run("text.insert", { text: "\n" })],
    ["Editor.string", "approximated", "The text of the whole document (a location argument is not used).", (s) => s.text()],
    ["Editor.isEmpty", "approximated", "True when the text is blank.", (s) => s.text().trim() === ""],
    ["Editor.marks", "approximated", "The marks on at the caret, by name.", (s) => Object.fromEntries(Object.entries(MARKS).filter(([, id]) => s.state(id)?.active).map(([k]) => [k, true]))],
    ["HistoryEditor.undo", "mapped", "Undoes the last step.", run("history.undo")],
    ["HistoryEditor.redo", "mapped", "Redoes the last undone step.", run("history.redo")],
    ["undo", "mapped", "Undoes the last step.", run("history.undo")],
    ["redo", "mapped", "Redoes the last undone step.", run("history.redo")],
    ["ReactEditor.focus", "mapped", "Focuses the editor.", (s) => { s.focus(); }],
    ["ReactEditor.blur", "mapped", "Takes the focus off.", (s) => { s.blur(); }],
    ["ReactEditor.isFocused", "approximated", "True when the focus is inside the editor.", (s) => (s.element as unknown as { matches(q: string): boolean }).matches(":focus-within")],
    ["ReactEditor.isReadOnly", "mapped", "True when the editor is read-only.", (s) => s.element.hasAttribute("readonly")],
  ];

  const taken = explicitMethods.map((r) => r[0]);

  const methods: MethodEntry[] = [
    ...explicitMethods,
    ...classify(words(documented.methods), taken, [
      [/^(Transforms|Node|Element|Text|Range|Point|Path|Operation)\./, "refused", "Works on Slate's document tree, paths and locations, which this editor does not expose. Use the HTML (the element's value), the selection and our commands."],
      [/^(Editor\.(above|after|before|edges|end|first|fragment|last|leaf|levels|next|node|nodes|parent|path|point|positions|previous|range|start|void|unhangRange|has.*|is.*|normalize|withoutNormalizing|path.*|point.*|range.*|delete.*|insertFragment|insertNode)|editor\..*)$/, "refused", "Works on Slate's document tree, locations and operations, which this editor does not expose. Use the HTML, the selection and our commands."],
      [/^(ReactEditor\.|HistoryEditor\.|with|use|history|writeHistory)/, "refused", "Plugs into Slate's component tree or history objects. The history and focus are the editor's own; see the mapped calls."],
      [/./, "refused", "No counterpart."],
    ]),
  ];

  const payload = (_d: unknown, surface: Surface): unknown[] => [valueOf(surface)];

  const events: EventEntry[] = [
    ["onChange", "approximated", "Called after each edit with a value of one paragraph per line.", "change", payload],
    ["onValueChange", "approximated", "Same as the change callback.", "change", payload],
    ["onSelectionChange", "approximated", "Called when the selection moves, with null (positions are not exposed).", "selection", () => [null]],
    ["onDOMBeforeInput", "refused", "Listen for the browser's own beforeinput event on the instance's element; the editor handles input itself."],
  ];

  return defineCompat({ product: "Slate", version: documented.version, source: "the API pages of the Slate documentation", options, methods, events, dotted: true });
}

/** Slate (documentation of 2026-12), as a compatibility package: `compat.mount(host, props)`. */
export const compat = /* @__PURE__ */ build();
