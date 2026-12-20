// A page that uses Draft.js can move to this editor in steps: `compat.mount(host, props)` builds our editor from the props the page gives the `Editor` component,
// and the instance answers the component's `focus` and `blur` and calls the change, focus and blur props with an object that reads like an editor state (its
// current content gives the plain text). Every prop, method and module function the Draft.js API reference lists has a row, with what it comes to here.
import { classify, defineCompat, htmlFromText, words, type EventEntry, type MethodEntry, type OptionEntry, type Surface } from "@rathkit/rte-compat-core";
import { documented } from "./documented.ts";


// The table is built inside one function, so a page that imports the package without using `compat` carries none of it.
function build() {
  /** What the change prop receives: enough of an editor state to read the content and the selection's focus. */
  function stateOf(surface: Surface): Record<string, unknown> {
    const content = { getPlainText: () => surface.text(), hasText: () => surface.text().trim() !== "", getBlocksAsArray: () => surface.text().split("\n").filter(Boolean).map((text) => ({ getText: () => text })) };
    const selection = { getHasFocus: () => surface.element.matches(":focus-within"), isCollapsed: () => true };
    return { getCurrentContent: () => content, getSelection: () => selection, getAllowUndo: () => true };
  }

  const explicitOptions: OptionEntry[] = [
    ["placeholder", "mapped", "The hint shown while the editor is empty.", (v, p) => { p.placeholder = String(v); }],
    ["readOnly", "mapped", "Makes the editor read-only.", (v, p) => { p.readOnly = Boolean(v); }],
    ["spellCheck", "mapped", "Turns the browser's spell checking on or off.", (v, p) => { p.spellcheck = Boolean(v); }],
    ["editorState", "approximated", "Its plain text (one paragraph per line) is the starting content; formats, entities and the selection are not read.", (v, p) => {
      const text = (v as { getCurrentContent?: () => { getPlainText?: () => string } } | undefined)?.getCurrentContent?.().getPlainText?.();
      if (typeof text === "string") p.html = htmlFromText(text);
    }],
    ["onChange", "approximated", "Called after each edit with an object that reads like an editor state; it does not hold the content to give back (the editor owns it).", (v, p) => { if (typeof v === "function") (p.on.onChange ??= []).push(v as never); }],
    ["onFocus", "mapped", "Called when the editor gains the focus.", (v, p) => { if (typeof v === "function") (p.on.onFocus ??= []).push(v as never); }],
    ["onBlur", "mapped", "Called when the editor loses the focus.", (v, p) => { if (typeof v === "function") (p.on.onBlur ??= []).push(v as never); }],
  ];

  const options: OptionEntry[] = [
    ...explicitOptions,
    ...classify(words(documented.options), explicitOptions.map((r) => r[0]), [
      [/^(handle.*|keyBindingFn)$/, "refused", "Intercepts keys, paste or drops before the editor sees them. Keys and paste follow the editor's own rules and the content policy; add behavior with a plugin."],
      [/^(blockRendererFn|blockRenderMap|blockStyleFn|customStyleMap|customStyleFn)$/, "refused", "Rendering by block or style key needs Draft's own block and style objects. The content's HTML elements are styled with CSS."],
      [/./, "ignored", "Accepted, with no effect here (the browser and the editor's own settings decide it)."],
    ]),
  ];

  const explicitMethods: MethodEntry[] = [
    ["focus", "mapped", "Focuses the editor.", (s) => { s.focus(); }],
    ["blur", "mapped", "Takes the focus off.", (s) => { s.blur(); }],
  ];

  const methods: MethodEntry[] = [
    ...explicitMethods,
    ...classify(words(documented.methods), ["focus", "blur"], [
      [/^(convertFromRaw|convertToRaw|convertFromHTML)$/, "refused", "Raw state and block arrays are Draft's own formats. The HTML is the content: read it from the element's value, and set it with the value."],
      [/^(EditorState|ContentState|SelectionState|Modifier)\./, "refused", "Immutable state objects have no counterpart: the editor owns the content. Read the HTML from the element, and change it with our commands."],
      [/^RichUtils\./, "refused", "Takes and returns an editor state. Run our commands on the editor instead (bold, italic, headings, lists, links)."],
      [/./, "refused", "No counterpart."],
    ]),
  ];

  const payload = (_detail: unknown, surface: Surface): unknown[] => [stateOf(surface)];

  const events: EventEntry[] = [
    ["onChange", "approximated", "Called after each edit with an editor-state-like object.", "change", payload],
    ["onFocus", "mapped", "The editor gained the focus.", "focus", () => []],
    ["onBlur", "mapped", "The editor lost the focus.", "blur", () => []],
  ];

  return defineCompat({ product: "Draft.js", version: documented.version, source: "the API reference pages of the Draft.js documentation", options, methods, events, dotted: true });
}

/** Draft.js 0.11, as a compatibility package: `compat.mount(host, editorProps)`. */
export const compat = /* @__PURE__ */ build();
