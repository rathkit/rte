// A page that uses Jodit can move to this editor in steps: `compat.mount(host, options)` builds our editor from the options the page gives the editor, and the instance answers the editor's methods
// (`getEditorValue`, `setEditorValue`, `execCommand`, `setReadOnly`, `focus`, `destruct`) and events. Every option, member and event name the Jodit documentation pages read list has a row, with what
// it comes to here.
import { classify, defineCompat, layoutFrom, words, type EventEntry, type MethodEntry, type OptionEntry, type Surface } from "@rathkit/rte-compat-core";
import { documented } from "./documented.ts";


// The table is built inside one function, so a page that imports the package without using `compat` carries none of it.
function build() {
  const BUTTONS: Record<string, string | null> = {
    undo: "undo", redo: "redo", bold: "bold", italic: "italic", underline: "underline", strikethrough: "strike", superscript: "superscript", subscript: "subscript", ul: "list-bulleted", ol: "list-numbered",
    outdent: "outdent", indent: "indent", link: "link", image: "image", table: "table", hr: "rule", eraser: "clear-format", source: "source", paragraph: "block",
    font: null, fontsize: null, brush: null, align: null, video: null, file: null, cut: null, copy: null, paste: null, selectall: null, copyformat: null, symbol: null, fullsize: null, print: null, about: null,
    find: null, preview: null, speechRecognize: null, spellcheck: null, lineHeight: null, classSpan: null, ai_assistant: null,
  };

  /** The layout of Jodit's buttons, given as a list or as a comma-separated string (`|` splits groups; `\n` is a line break). */
  function layoutOf(value: unknown): string | undefined {
    const items = Array.isArray(value) ? value : typeof value === "string" ? value.split(",") : undefined;
    if (!items) return undefined;
    const groups: string[][] = [[]];
    for (const item of items) { const name = typeof item === "string" ? item.trim() : ""; if (name === "|" || name === "\n") groups.push([]); else if (name) groups.at(-1)!.push(name); }
    return layoutFrom(groups, BUTTONS).layout;
  }

  const explicitOptions: OptionEntry[] = [
    ["readonly", "mapped", "Makes the editor read-only.", (v, p) => { p.readOnly = Boolean(v); }],
    ["disabled", "mapped", "Blocks editing.", (v, p) => { p.disabled = Boolean(v); }],
    ["placeholder", "mapped", "The hint shown while the editor is empty.", (v, p) => { p.placeholder = String(v); }],
    ["showPlaceholder", "mapped", "False removes the hint.", (v, p) => { if (v === false) delete p.placeholder; }],
    ["autofocus", "mapped", "Focuses the editor once it is built.", (v, p) => { p.autofocus = Boolean(v); }],
    ["spellcheck", "mapped", "Turns the browser's spell checking on or off.", (v, p) => { p.spellcheck = Boolean(v); }],
    ["toolbar", "approximated", "False removes the toolbar (a container selector is not used).", (v, p) => { if (v === false) p.layout = false; }],
    ["buttons", "approximated", "The buttons become our toolbar layout, group by group; buttons with no item of ours (fonts, colors, alignment, video, print) are left out.", (v, p) => { const l = layoutOf(v); if (l !== undefined) p.layout = l; }],
    ["toolbarSticky", "mapped", "Keeps the toolbar in view while the page scrolls.", (v, p) => { p.sticky = Boolean(v); }],
    ["limitChars", "approximated", "The most characters the editor takes (false removes the limit).", (v, p) => { if (typeof v === "number") p.maxlength = v; }],
    ["theme", "approximated", "The dark theme becomes the dark scheme; any other becomes the light one.", (v, p) => { p.scheme = v === "dark" ? "dark" : "light"; }],
    ["events", "mapped", "Each handler is registered as a listener on the instance (see the events below for which are sent).", (v, p) => {
      if (v && typeof v === "object") for (const [k, fn] of Object.entries(v)) if (typeof fn === "function") (p.on[k] ??= []).push(fn as never);
    }],
  ];

  const options: OptionEntry[] = [
    ...explicitOptions,
    ...classify(words(documented.options), explicitOptions.map((r) => r[0]), [
      [/^(cleanHTML\.(allowTags|denyTags|allowedStyles|sanitizer|disableCleanFilter|replaceOldTags)|dtd(\..*)?)$/, "refused", "A list of tags, styles or filters to keep or drop. What the content keeps is set through the content policy, not by these lists."],
      [/^(uploader(\..*)?|filebrowser|imageeditor|file(\..*)?|image|video(\..*)?|enableDragAndDropFileToEditor|aiAssistant|speechRecognize(\..*)?|extraPlugins|disablePlugins|basePath|minified|controls|extraButtons|extraIcons|popup|shortcuts|commandToHotkeys)$/, "refused", "Uploads, pickers, plugins and custom buttons are written against Jodit's own objects. Uploads go through the upload hooks (see UPLOADS.md); add a toolbar item with `editor.ui.add`."],
      [/^(width|height|minWidth|minHeight|maxWidth|maxHeight|style|containerStyle|styleValues|className|editorClassName|zIndex|tabIndex|iframe.*|inline|fullsize|globalFullSize|direction|language|i18n|debugLanguage|textIcons|toolbarAdaptive|toolbarButtonSize|toolbarInline.*|toolbarDisableStickyForMobile|toolbarStickyOffset|buttons(MD|SM|XS)|size(LG|MD|SM)|statusbar|showCharsCounter|showWordsCounter|showXPathInStatusbar|hidePoweredByJodit)$/, "ignored", "Size, placement, language, status bar and responsive settings follow the host, CSS and the interface's own settings."],
      [/./, "ignored", "Accepted, with no effect here."],
    ]),
  ];

  const run = (command: string, argument?: unknown): ((s: Surface) => void) => (s) => { s.run(command, argument); };

  const COMMANDS: Record<string, (s: Surface, value: unknown) => void> = {
    bold: run("format.bold"), italic: run("format.italic"), underline: run("format.underline"), strikethrough: run("format.strike"), superscript: run("format.superscript"), subscript: run("format.subscript"),
    removeformat: run("format.clear"), insertunorderedlist: run("list.bulleted"), insertorderedlist: run("list.numbered"), indent: run("block.indent"), outdent: run("block.outdent"),
    inserthorizontalrule: run("block.rule"), undo: run("history.undo"), redo: run("history.redo"), selectall: run("selection.all"),
    justifyleft: run("block.align", "left"), justifycenter: run("block.align", "center"), justifyright: run("block.align", "right"), justifyfull: run("block.align", "justify"),
    forecolor: (s, v) => { s.run("format.color", v); }, hilitecolor: (s, v) => { s.run("format.background", v); }, backcolor: (s, v) => { s.run("format.background", v); },
    formatblock: (s, v) => { const m = /^h([1-6])$/i.exec(String(v)); if (m) s.run("block.heading", Number(m[1])); else if (/^p$/i.test(String(v))) s.run("block.paragraph"); else if (/^blockquote$/i.test(String(v))) s.run("block.quote"); else throw new Error(`Jodit block format "${String(v)}" has no counterpart here: use p, h1 to h6 or blockquote.`); },
    createlink: (s, v) => { s.run("link.set", { href: String(v), newTab: false }); }, unlink: run("link.remove"),
    insertimage: (s, v) => { s.run("image.insert", { src: String(v), alt: "" }); },
    inserthtml: (s, v) => { s.run("text.insert", { text: String(v) }); },
  };

  const explicitMethods: MethodEntry[] = [
    ["getEditorValue", "mapped", "The document as HTML.", (s) => s.html()],
    ["getElementValue", "mapped", "The document as HTML.", (s) => s.html()],
    ["setEditorValue", "mapped", "Replaces the document with the HTML; the history starts again.", (s, html: string) => { s.setHtml(String(html)); }],
    ["focus", "mapped", "Focuses the editor.", (s) => { s.focus(); }],
    ["setReadOnly", "mapped", "Makes the editor read-only or editable.", (s, readOnly: boolean) => { s.setReadOnly(Boolean(readOnly)); }],
    ["getReadOnly", "mapped", "True when the editor is read-only.", (s) => s.element.hasAttribute("readonly")],
    ["setDisabled", "mapped", "Blocks or allows editing.", (s, disabled: boolean) => { s.setDisabled(Boolean(disabled)); }],
    ["getDisabled", "mapped", "True when editing is blocked.", (s) => s.element.hasAttribute("disabled")],
    ["destruct", "mapped", "Takes the editor down and puts the host back.", (s) => { s.destroy(); }],
    ["waitForReady", "mapped", "A promise that resolves once the editor is built.", (s) => s.whenReady().then(() => undefined)],
    ["isFocused", "approximated", "Call it to read whether the editor has the focus.", (s) => (s.element as unknown as { matches(q: string): boolean }).matches(":focus-within")],
    ["execCommand", "approximated", "Runs the commands the table of this package lists (formats, lists, indent, rule, history, alignment, colors, block formats, link, image, html); throws for others.", (s, command: string, _second?: unknown, value?: unknown) => {
      const run2 = COMMANDS[command.toLowerCase()];
      if (!run2) throw new Error(`Jodit command "${command}" has no counterpart here.`);
      run2(s, value);
    }],
    ["selection.focus", "mapped", "Focuses the editor.", (s) => { s.focus(); return true; }],
    ["selection.insertHTML", "approximated", "Types the content at the caret; HTML is typed as text.", (s, html: string) => { s.run("text.insert", { text: String(html) }); }],
    ["selection.isCollapsed", "approximated", "Always true: the selection's range is not read.", () => true],
    ["toggleMode", "ignored", "There is one mode; the source view is a toolbar item.", undefined as never],
  ];

  const explicitKept = explicitMethods.filter((m) => m[1] !== "ignored");

  const methods: MethodEntry[] = [
    ...explicitKept,
    ...classify(words(documented.methods), explicitKept.map((r) => r[0]), [
      [/^(value|text)$/, "refused", "A property that is read and written as an assignment; here use getEditorValue and setEditorValue."],
      [/^(toggleMode|setMode|getMode|getRealMode|mode|isEditorMode|toggleFullSize|isFullSize|lock|unlock|isLocked|isLockedNotBy|setPanel|dlg|alert|confirm|prompt|i18n|getVersion|version|className|uid|id|isJodit|isView|isReady|isDestructed|isInDestruct|componentStatus|setStatus|hookStatus)$/, "ignored", "No counterpart: nothing to switch, lock or look up here."],
      [/^(Jodit\.|events\.|e\.|s\.|selection\.)/, "refused", "Works on Jodit's own class, event emitter or ranges. Use the instance's event methods, the selection and our commands."],
      [/./, "refused", "Works on Jodit's own modules, places, buttons or containers. Use the element and our commands."],
    ]),
  ];

  const detail = (): unknown[] => [];

  const events: EventEntry[] = [
    ["afterInit", "mapped", "The editor is built and usable.", "ready", detail],
    ["ready", "mapped", "The editor is built and usable.", "ready", detail],
    ["change", "mapped", "Sent after each edit.", "change", detail],
    ...classify(words(documented.events), ["afterInit", "ready", "change"], [
      [/^(beforeCommand|openDialog|closeDialog|afterClose)$/, "refused", "Jodit's command and dialog hooks have no counterpart."],
      [/./, "ignored", "No counterpart: the editor has no such step."],
    ]),
  ];

  return defineCompat({ product: "Jodit", version: documented.version, source: "the options, class, events and selection pages of the Jodit documentation", options, methods, events, dotted: true });
}

/** Jodit 4.13.9, as a compatibility package: `compat.mount(host, options)`. */
export const compat = /* @__PURE__ */ build();
