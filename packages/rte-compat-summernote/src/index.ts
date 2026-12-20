// A page that uses Summernote 0.9 can move to this editor in steps: `compat.mount(host, options)` builds our editor from the options the page passes to
// `$(el).summernote(options)`, and the instance answers the plugin's methods (`instance.call("code")`, or the method by name) and callbacks. Every option, method and
// callback the Summernote 0.9.0 documentation lists has a row, with what it comes to here.
import { classify, defineCompat, layoutFrom, words, type EventEntry, type MethodEntry, type OptionEntry, type Surface } from "@rathkit/rte-compat-core";
import { documented } from "./documented.ts";


// The table is built inside one function, so a page that imports the package without using `compat` carries none of it.
function build() {
  const BUTTONS: Record<string, string | null> = {
    style: "block", bold: "bold", italic: "italic", underline: "underline", strikethrough: "strike", superscript: "superscript", subscript: "subscript", clear: "clear-format",
    ul: "list-bulleted", ol: "list-numbered", link: "link", picture: "image", table: "table", hr: "rule", undo: "undo", redo: "redo", codeview: "source", help: "shortcuts",
    fontname: null, fontsize: null, fontsizeunit: null, color: null, paragraph: null, height: null, video: null, fullscreen: null,
  };

  /** The layout a Summernote toolbar (a list of `[group, [buttons]]`) comes to. */
  function layoutOf(toolbar: unknown): string | undefined {
    if (!Array.isArray(toolbar)) return undefined;
    return layoutFrom(toolbar.map((group) => (Array.isArray(group) && Array.isArray(group[1]) ? (group[1] as string[]) : [])), BUTTONS).layout;
  }

  const explicitOptions: OptionEntry[] = [
    ["toolbar", "approximated", "The buttons become our toolbar layout, group by group; buttons with no item of ours (fonts, sizes, colors, paragraph, height) are left out.", (v, p) => { const l = layoutOf(v); if (l !== undefined) p.layout = l; else if (v === false || v === null) p.layout = false; }],
    ["placeholder", "mapped", "The hint shown while the editor is empty.", (v, p) => { p.placeholder = String(v); }],
    ["focus", "mapped", "Focuses the editor once it is built.", (v, p) => { p.autofocus = Boolean(v); }],
    ["spellCheck", "mapped", "Turns the browser's spell checking on or off.", (v, p) => { p.spellcheck = Boolean(v); }],
    ["callbacks", "mapped", "Each callback is registered as a listener on the instance (see the callbacks below for which ones are supported).", (v, p) => {
      if (v && typeof v === "object") for (const [k, fn] of Object.entries(v)) if (typeof fn === "function") (p.on[k] ??= []).push(fn as (...a: unknown[]) => void);
    }],
  ];

  const options: OptionEntry[] = [
    ...explicitOptions,
    ...classify(words(documented.options), explicitOptions.map((r) => r[0]), [
      [/^(height|minHeight|maxHeight)$/, "ignored", "The editor takes the size of its host: set `height`, `min-height` or `max-height` in CSS on the host."],
      [/^(popover|popover\..*)$/, "ignored", "Our interface shows its own popups (link, image, table); their buttons are not chosen by a list."],
      [/^(styleTags|fontNames|fontNamesIgnoreCheck|addDefaultFonts|fontSizeUnits|lineHeights|blockquoteBreakingLevel)$/, "ignored", "Choices for dropdowns that our interface does not have (fonts, sizes, line heights) or fixed behavior (quotes)."],
      [/^(buttons|modules|icons)$/, "refused", "Custom buttons, modules and icons are written against Summernote's own objects. Add an item with `editor.ui.add`, or a plugin; icons come from the icons package."],
      [/^(codeview.*)$/, "ignored", "The HTML source view has its own filtering through the content profile, not these switches."],
      [/^(dialogsInBody|dialogsFade|inheritPlaceholder|disableGrammar|tabsize|tabDisable|shortcuts|disableDragAndDrop|lang)$/, "ignored", "No counterpart: dialogs are placed by the interface, and keys, drag and drop, and language follow the editor's own settings."],
      [/./, "ignored", "Accepted, with no effect here."],
    ]),
  ];

  const surfaceRun = (command: string, argument?: unknown): ((s: Surface) => void) => (s) => { s.run(command, argument); };

  const alignOf = (a: string): MethodEntry => [`justify${a}`, "mapped", `Aligns the paragraphs ${a.toLowerCase()}.`, surfaceRun("block.align", a === "Full" ? "justify" : a.toLowerCase())];

  const explicitMethods: MethodEntry[] = [
    ["destroy", "mapped", "Takes the editor down and puts the host back.", (s) => { s.destroy(); }],
    ["code", "mapped", "Without an argument, the document's HTML; with one, replaces the document with it.", function (s, html?: string) { if (html === undefined) return s.html(); s.setHtml(html); return undefined; }],
    ["focus", "mapped", "Focuses the editor.", (s) => { s.focus(); }],
    ["disable", "mapped", "Makes the editor read-only.", (s) => { s.setReadOnly(true); }],
    ["enable", "mapped", "Makes the editor editable again.", (s) => { s.setReadOnly(false); }],
    ["isEmpty", "approximated", "True when the text is blank (an image or a rule alone counts as empty).", (s) => s.text().trim() === ""],
    ["reset", "mapped", "Empties the document and its history.", (s) => { s.setHtml(""); }],
    ["undo", "mapped", "Undoes the last step.", surfaceRun("history.undo")],
    ["redo", "mapped", "Redoes the last undone step.", surfaceRun("history.redo")],
    ["backColor", "mapped", "Sets the highlight color of the selection.", (s, c: string) => { s.run("format.background", c); }],
    ["foreColor", "mapped", "Sets the text color of the selection.", (s, c: string) => { s.run("format.color", c); }],
    ["bold", "mapped", "Toggles bold.", surfaceRun("format.bold")],
    ["italic", "mapped", "Toggles italic.", surfaceRun("format.italic")],
    ["underline", "mapped", "Toggles underline.", surfaceRun("format.underline")],
    ["strikethrough", "mapped", "Toggles strikethrough.", surfaceRun("format.strike")],
    ["superscript", "mapped", "Toggles superscript.", surfaceRun("format.superscript")],
    ["subscript", "mapped", "Toggles subscript.", surfaceRun("format.subscript")],
    ["removeFormat", "mapped", "Takes off the formatting of the selection.", surfaceRun("format.clear")],
    ...[1, 2, 3, 4, 5, 6].map((n): MethodEntry => [`formatH${n}`, "mapped", `Makes the paragraphs heading ${n}.`, surfaceRun("block.heading", n)]),
    ["formatPara", "mapped", "Makes the block a paragraph.", surfaceRun("block.paragraph")],
    ["indent", "mapped", "Indents the paragraphs.", surfaceRun("block.indent")],
    ["outdent", "mapped", "Outdents the paragraphs.", surfaceRun("block.outdent")],
    ["insertOrderedList", "mapped", "Makes a numbered list.", surfaceRun("list.numbered")],
    ["insertUnorderedList", "mapped", "Makes a bulleted list.", surfaceRun("list.bulleted")],
    alignOf("Left"), alignOf("Right"), alignOf("Center"), alignOf("Full"),
    ["createLink", "mapped", "Sets a link on the selection from `{ text, url, isNewWindow }` (the text is not used: the selection keeps its own).", (s, link: { url: string; isNewWindow?: boolean }) => { s.run("link.set", { href: link.url, newTab: Boolean(link.isNewWindow) }); }],
    ["unlink", "mapped", "Removes the link.", surfaceRun("link.remove")],
    ["insertImage", "mapped", "Inserts an image from its address.", (s, url: string) => { s.run("image.insert", { src: url, alt: "" }); }],
    ["insertText", "mapped", "Types the text at the caret.", (s, text: string) => { s.run("text.insert", { text }); }],
    ["editor.insertHorizontalRule", "mapped", "Inserts a horizontal rule.", surfaceRun("block.rule")],
  ];

  const methods: MethodEntry[] = [
    ...explicitMethods,
    ...classify(words(documented.methods), explicitMethods.map((r) => r[0]), [
      [/^pasteHTML$/, "refused", "Pasting runs through the editor's own paste rules, which are not callable with a string; set a whole document with `code(html)`."],
      [/^(fontName|fontSize|fontSizeUnit|lineHeight)$/, "refused", "The editor has no font, size or line-height commands; text carries what the content policy allows."],
      [/^(codeview\.toggle|fullscreen\.toggle|fullscreen\.isFullscreen)$/, "refused", "Run the toolbar's own items (source, full screen) from the interface, or set `fullscreen` on the editor."],
      [/./, "refused", "Works on Summernote's own ranges and nodes (a saved range, a DOM node to insert, a paragraph to insert). Use the selection and our commands."],
    ]),
  ];

  const explicitEvents: EventEntry[] = [
    ["onChange", "approximated", "Called after each edit with the HTML and the editor element; not for changes made by `code(html)`.", "change", (d) => [d.html, undefined]],
    ["onFocus", "mapped", "The editor gained the focus.", "focus", () => []],
    ["onBlur", "mapped", "The editor lost the focus.", "blur", () => []],
    ["onInit", "mapped", "The editor is built and usable.", "ready", () => []],
  ];

  const events: EventEntry[] = [
    ...explicitEvents,
    ...classify(words(documented.events), explicitEvents.map((r) => r[0]), [
      [/^on(Keyup|Keydown|MouseDown|MouseUp|Enter|Paste|Scroll)$/, "refused", "Listen for the browser event on the editor element (`instance.element`) instead; the editor handles keys and paste itself."],
      [/^on(Image|Blur|Dialog|Change|Before).*/, "ignored", "No counterpart: upload, dialogs, code view and commands have their own hooks (see UPLOADS.md and the plugin guide)."],
      [/./, "ignored", "No counterpart."],
    ]),
  ];

  return defineCompat({ product: "Summernote", version: documented.version, source: "https://summernote.org/deep-dive/", options, methods, events, dotted: true });
}

/** Summernote 0.9.0, as a compatibility package: `compat.mount(host, summernoteOptions)`. */
export const compat = /* @__PURE__ */ build();
