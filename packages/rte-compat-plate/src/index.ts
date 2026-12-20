// A page that uses Plate can move to this editor in steps: `compat.mount(host, options)` builds our editor from the options the page gives the editor and the content component (the value can be a list of
// nodes or an HTML string), and the instance answers the editor's transforms and queries that have a counterpart, as `instance.tf.toggleMark("bold")` and `instance.api.string()`. Every option, method and
// event name the Plate pages read list has a row, with what it comes to here; the list is partial (see the source note).
import { classify, defineCompat, words, type EventEntry, type MethodEntry, type OptionEntry, type Surface } from "@rathkit/rte-compat-core";
import { documented } from "./documented.ts";

type Node = { type?: string; text?: string; children?: Node[]; url?: string; [mark: string]: unknown };

/** HTML for a Plate value made of the usual elements (paragraphs, headings, quotes, lists, links, code) and the bold, italic, underline, strikethrough and code marks. */
export function htmlFromNodes(nodes: readonly Node[]): string {
  const one = (node: Node): string => {
    if (typeof node.text === "string") {
      let html = escapeText(node.text);
      for (const [mark, tag] of [["code", "code"], ["bold", "strong"], ["italic", "em"], ["underline", "u"], ["strikethrough", "s"]] as const) if (node[mark]) html = `<${tag}>${html}</${tag}>`;
      return html;
    }
    const inner = (node.children ?? []).map(one).join("");
    if (node.type === "a" && typeof node.url === "string") return `<a href="${escapeText(node.url).replace(/"/g, "&quot;")}">${inner}</a>`;
    const tag = BLOCKS[node.type ?? "p"] ?? "p";
    return `<${tag}>${inner}</${tag}>`;
  };
  return nodes.map(one).join("");
}

const escapeText = (text: string): string => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const BLOCKS: Record<string, string> = { p: "p", paragraph: "p", h1: "h1", h2: "h2", h3: "h3", h4: "h4", h5: "h5", h6: "h6", blockquote: "blockquote", ul: "ul", ol: "ol", li: "li", lic: "li", code_block: "pre", code_line: "div" };

const html = (value: unknown): string | undefined => (typeof value === "string" ? value : Array.isArray(value) ? htmlFromNodes(value as Node[]) : undefined);


// The table is built inside one function, so a page that imports the package without using `compat` carries none of it.
function build() {
  const valueOf = (surface: Surface): Node[] => surface.text().split("\n").filter((line, i, all) => line !== "" || i < all.length - 1).map((text) => ({ type: "p", children: [{ text }] }));

  const explicitOptions: OptionEntry[] = [
  ["authored", "approximated", "54 beta: the starting document as HTML or nodes (same as the value setting).", (v, p) => { const h = html(v); if (h !== undefined) p.html = h; }],
  ["onCommit", "approximated", "54 beta: called after each edit with the value as one paragraph per line.", (v, p) => { if (typeof v === "function") (p.on.onChange ??= []).push(v as never); }],
    ["value", "approximated", "The starting document: an HTML string, or nodes (paragraphs, headings, quotes, lists, links, code with the usual marks).", (v, p) => { const h = html(v); if (h !== undefined) p.html = h; }],
    ["readOnly", "mapped", "Makes the editor read-only.", (v, p) => { p.readOnly = Boolean(v); }],
    ["disabled", "mapped", "Blocks editing.", (v, p) => { p.disabled = Boolean(v); }],
    ["placeholder", "mapped", "The hint shown while the editor is empty.", (v, p) => { p.placeholder = String(v); }],
    ["maxLength", "mapped", "The most characters the editor takes.", (v, p) => { p.maxlength = Number(v); }],
    ["autoSelect", "approximated", "Focuses the editor once it is built (the start or the end is not chosen).", (v, p) => { p.autofocus = Boolean(v); }],
    ["onReady", "approximated", "Called once the editor is built, with an object holding the editor and the value.", (v, p) => { if (typeof v === "function") (p.on.onReady ??= []).push(v as never); }],
    ["onChange", "approximated", "Called after each edit with the value as one paragraph per line (the marks and elements are not rebuilt).", (v, p) => { if (typeof v === "function") (p.on.onChange ??= []).push(v as never); }],
    ["onValueChange", "approximated", "Same as the change callback.", (v, p) => { if (typeof v === "function") (p.on.onValueChange ??= []).push(v as never); }],
    ["onSelectionChange", "approximated", "Called when the selection moves, with a null selection (positions are not exposed).", (v, p) => { if (typeof v === "function") (p.on.onSelectionChange ??= []).push(v as never); }],
  ];

  const options: OptionEntry[] = [
    ...explicitOptions,
    ...classify(words(documented.options), explicitOptions.map((r) => r[0]), [
      [/^(plugins|rootPlugin|presentation|virtualized|lens|initialState|schema|root|document|formats|bindings|userId|renderUnknownElement|inertRemoteMedia|onCopy|onPasteResult|onDropResult|onPointerSelectionEnd|extendEditor|api|transforms|handlers|inject|override|render.*|decorate|shortcuts|useHooks|transformInitialValue|normalizeInitialValue|onNodeChange|onTextChange|onDOMBeforeInput|onKeyDown|scrollSelectionIntoView|editor)$/, "refused", "Hooks into Plate's own plugin system and rendering. The formats are built in; add behavior with a plugin (see the plugin guide) and style the content's HTML elements with CSS."],
      [/./, "ignored", "Accepted, with no effect here."],
    ]),
  ];

  const MARKS: Record<string, string> = { bold: "format.bold", italic: "format.italic", underline: "format.underline", strikethrough: "format.strike", code: "format.code", subscript: "format.subscript", superscript: "format.superscript" };

  const markId = (key: string): string => {
    const id = MARKS[key];
    if (!id) throw new Error(`Plate mark "${key}" has no counterpart here: use bold, italic, underline, strikethrough, code, subscript or superscript.`);
    return id;
  };

  const explicitMethods: MethodEntry[] = [
  ["update.marks.toggle", "approximated", "54 beta: toggles a mark (same marks as the 53 transform).", (s, key: string) => { s.run(markId(key)); }],
  ["update.text.insert", "mapped", "54 beta: types the text at the caret.", (s, text: string) => { s.run("text.insert", { text: String(text) }); }],
  ["update.value.replace", "approximated", "54 beta: replaces the document with an HTML string or nodes; the history starts again.", (s, value: unknown) => { s.setHtml(html(value) ?? ""); }],
  ["read.text.string", "approximated", "54 beta: the text of the whole document (a location argument is not used).", (s) => s.text()],
  ["read.selection", "refused", "54 beta: positions are not exposed here, so this returns null.", () => null],
  ["read.selection.isExpanded", "refused", "54 beta: positions are not exposed here, so this returns false.", () => false],
  ["read.value", "approximated", "54 beta: the value as one paragraph per line.", (s) => valueOf(s)],
  ["read.children", "approximated", "54 beta: the value as one paragraph per line.", (s) => valueOf(s)],
  ["api.dom.focus", "mapped", "54 beta: focuses the editor.", (s) => { s.focus(); }],
  ["api.html.serialize", "approximated", "54 beta: the document's HTML (options are not used).", (s) => s.html()],
  ["api.html.parse", "approximated", "54 beta: sets the document from an HTML string.", (s, h: string) => { s.setHtml(String(h)); }],
  ["can.command", "refused", "54 beta: a dry run needs Plate's own transactions. Check the command's state with our commands instead.", () => false],
    ["tf.toggleMark", "approximated", "Toggles bold, italic, underline, strikethrough, code, subscript or superscript (the remove option is not used).", (s, key: string) => { s.run(markId(key)); }],
    ["tf.insertBreak", "mapped", "Splits the block, as Return does.", (s) => { s.run("text.insert", { text: "\n" }); }],
    ["tf.insertText", "mapped", "Types the text at the caret (the location option is not used).", (s, text: string) => { s.run("text.insert", { text: String(text) }); }],
    ["tf.setValue", "approximated", "Replaces the document with an HTML string or nodes (see the value row); the history starts again.", (s, value: unknown) => { s.setHtml(html(value) ?? ""); }],
    ["tf.reset", "mapped", "Empties the document.", (s) => { s.setHtml(""); }],
    ["tf.insert.link", "approximated", "Sets a link on the selection from an object with the address as its url.", (s, options: { createLinkNodeOptions?: { url?: string }; url?: string }) => { s.run("link.set", { href: String(options.createLinkNodeOptions?.url ?? options.url ?? ""), newTab: false }); }],
    ["api.isEmpty", "approximated", "True when the text is blank (a location argument is not used).", (s) => s.text().trim() === ""],
    ["api.string", "approximated", "The text of the whole document (a location argument is not used).", (s) => s.text()],
    ["api.hasMark", "approximated", "True when the mark is on at the caret.", (s, key: string) => Boolean(s.state(markId(key))?.active)],
  ];

  const methods: MethodEntry[] = [
    ...explicitMethods,
    ...classify(words(documented.methods), explicitMethods.map((r) => r[0]), [
      [/^api\.markdown\./, "refused", "Converts Plate's nodes to and from markdown. The content is HTML: read it from the element's value."],
      [/./, "refused", "Works on Plate's nodes and locations, which this editor does not expose. Use the HTML, the selection and our commands."],
    ]),
  ];

  const payload = (_d: unknown, s: Surface): unknown[] => [{ value: valueOf(s) }];

  const events: EventEntry[] = [
    ["onReady", "approximated", "Sent when the editor is built.", "ready", (_d, s) => [{ value: valueOf(s), isAsync: false }]],
    ["onChange", "approximated", "Sent after each edit with the value as one paragraph per line.", "change", payload],
    ["onValueChange", "approximated", "Sent after each edit with the value as one paragraph per line.", "change", payload],
    ["onSelectionChange", "approximated", "Sent when the selection moves, with null.", "selection", () => [{ selection: null }]],
  ];

  return defineCompat({ product: "Plate", version: documented.version, source: "the core API, component and editor-method pages of the Plate documentation (53 and 54 beta)", options, methods, events, dotted: true });
}

/** Plate (53 and 54 beta, partial), as a compatibility package: `compat.mount(host, options)`. */
export const compat = /* @__PURE__ */ build();
