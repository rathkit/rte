// A page that uses TinyMCE can move to this editor in steps: `compat.mount(host, init)` builds our editor from the object the page passes to `tinymce.init`, and the instance
// answers the editor object's methods (`getContent`, `setContent`, `execCommand`, `queryCommandState`, `on`) and events. Every option, method, property and event the TinyMCE 8
// documentation pages read list has a row, with what it comes to here.
import { classify, defineCompat, layoutFrom, words, type EventEntry, type MethodEntry, type OptionEntry, type Surface } from "@rathkit/rte-compat-core";
import { documented } from "./documented.ts";


// The table is built inside one function, so a page that imports the package without using `compat` carries none of it.
function build() {
  const BUTTONS: Record<string, string | null> = {
    undo: "undo", redo: "redo", bold: "bold", italic: "italic", underline: "underline", strikethrough: "strike", subscript: "subscript", superscript: "superscript", blocks: "block",
    bullist: "list-bulleted", numlist: "list-numbered", outdent: "outdent", indent: "indent", link: "link", image: "image", table: "table", blockquote: "quote", code: "source",
    removeformat: "clear-format", hr: "rule", styles: null, fontfamily: null, fontsize: null, forecolor: null, backcolor: null, alignleft: null, aligncenter: null, alignright: null,
    alignjustify: null, align: null, lineheight: null, media: null, charmap: null, emoticons: null, fullscreen: null, preview: null, searchreplace: null, help: null, visualblocks: null,
  };

  /** The toolbar layout of a TinyMCE toolbar string (groups split by `|`, items by spaces). */
  function layoutOf(toolbar: unknown): string | false | undefined {
    if (toolbar === false) return false;
    const text = Array.isArray(toolbar) ? toolbar.join(" ") : typeof toolbar === "string" ? toolbar : undefined;
    if (text === undefined) return undefined;
    return layoutFrom(text.split("|").map((group) => words(group)), BUTTONS).layout;
  }

  const explicitOptions: OptionEntry[] = [
    ["placeholder", "mapped", "The hint shown while the editor is empty.", (v, p) => { p.placeholder = String(v); }],
    ["readonly", "mapped", "Makes the editor read-only.", (v, p) => { p.readOnly = v === true || v === 1 || v === "1"; }],
    ["disabled", "mapped", "Blocks editing.", (v, p) => { p.disabled = Boolean(v); }],
    ["auto_focus", "approximated", "Focuses the editor once it is built (the id of the editor to focus is not compared).", (v, p) => { p.autofocus = Boolean(v); }],
    ["toolbar", "approximated", "The buttons become our toolbar layout, group by group; buttons with no item of ours (alignment, fonts, colors, media) are left out. False removes the toolbar.", (v, p) => { const l = layoutOf(v); if (l !== undefined) p.layout = l; }],
    ["menubar", "ignored", "There is no menu bar; the toolbar and the selection toolbar carry the actions.", () => undefined],
  ];

  const options: OptionEntry[] = [
    ...explicitOptions,
    ...classify(words(documented.options), explicitOptions.map((r) => r[0]), [
      [/^(setup|init_instance_callback|external_plugins|custom_ui_selector|schema|valid_elements|extended_valid_elements|valid_children|valid_classes|valid_styles|invalid_elements|invalid_styles|custom_elements|text_patterns|text_patterns_lookup|typeahead_urls)$/, "refused", "Hooks into TinyMCE's own objects or a filter written in its schema syntax. Bind events after the mount with `on`; set what the content keeps through the content policy."],
      [/^(toolbar_.*|quickbars_.*|editimage_toolbar|link_context_toolbar|table_toolbar|fixed_toolbar_container.*)$/, "ignored", "Toolbar placement and context toolbars are chosen by the interface package's own settings."],
      [/^table_.*$/, "ignored", "Table defaults follow the table feature's own settings."],
      [/./, "ignored", "Accepted, with no effect here (selection of the host, plugins, skins, paths, encoding and filtering follow the editor's own settings)."],
    ]),
  ];

  const COMMAND: Record<string, (s: Surface, value: unknown) => void> = {
    Bold: (s) => { s.run("format.bold"); }, Italic: (s) => { s.run("format.italic"); }, Underline: (s) => { s.run("format.underline"); }, Strikethrough: (s) => { s.run("format.strike"); },
    Superscript: (s) => { s.run("format.superscript"); }, Subscript: (s) => { s.run("format.subscript"); }, RemoveFormat: (s) => { s.run("format.clear"); },
    ForeColor: (s, v) => { s.run("format.color", v); }, BackColor: (s, v) => { s.run("format.background", v); }, HiliteColor: (s, v) => { s.run("format.background", v); },
    JustifyLeft: (s) => { s.run("block.align", "left"); }, JustifyCenter: (s) => { s.run("block.align", "center"); }, JustifyRight: (s) => { s.run("block.align", "right"); }, JustifyFull: (s) => { s.run("block.align", "justify"); },
    Indent: (s) => { s.run("block.indent"); }, Outdent: (s) => { s.run("block.outdent"); },
    InsertUnorderedList: (s) => { s.run("list.bulleted"); }, InsertOrderedList: (s) => { s.run("list.numbered"); },
    CreateLink: (s, v) => { s.run("link.set", { href: String(v), newTab: false }); }, mceInsertLink: (s, v) => { s.run("link.set", { href: typeof v === "string" ? v : String((v as { href?: string }).href ?? ""), newTab: false }); }, Unlink: (s) => { s.run("link.remove"); },
    InsertHorizontalRule: (s) => { s.run("block.rule"); }, mceBlockQuote: (s) => { s.run("block.quote"); },
    FormatBlock: (s, v) => { const m = /^h([1-6])$/i.exec(String(v)); if (m) s.run("block.heading", Number(m[1])); else if (/^p$/i.test(String(v))) s.run("block.paragraph"); else throw new Error(`TinyMCE block format "${String(v)}" has no counterpart here: use p or h1 to h6.`); },
    InsertText: (s, v) => { s.run("text.insert", { text: String(v) }); }, mceInsertContent: (s, v) => { s.run("text.insert", { text: String(v) }); },
    mceSetContent: (s, v) => { s.setHtml(String(v)); }, mceFocus: (s) => { s.focus(); }, SelectAll: (s) => { s.run("selection.all"); },
    Undo: (s) => { s.run("history.undo"); }, Redo: (s) => { s.run("history.redo"); },
  };

  const STATE: Record<string, string> = { Bold: "format.bold", Italic: "format.italic", Underline: "format.underline", Strikethrough: "format.strike", Superscript: "format.superscript", Subscript: "format.subscript" };

  const explicitMethods: MethodEntry[] = [
    ["getContent", "approximated", "The document as HTML; with the text format, as text (the other formats and the content hooks are not used).", (s, args?: { format?: string }) => (args?.format === "text" ? s.text() : s.html())],
    ["setContent", "mapped", "Replaces the document with the HTML; the history starts again.", (s, html: string) => { s.setHtml(String(html)); }],
    ["insertContent", "approximated", "Types the content at the caret; HTML is typed as text.", (s, html: string) => { s.run("text.insert", { text: String(html) }); }],
    ["resetContent", "mapped", "Replaces the document with the HTML, or empties it.", (s, html?: string) => { s.setHtml(html ?? ""); }],
    ["execCommand", "approximated", "Runs the commands the table of this package lists (formats, colors, alignment, indent, lists, links, rules, block formats, text and content insertion, undo, redo); false for others.", (s, command: string, _ui?: unknown, value?: unknown) => {
      const run = COMMAND[command];
      if (!run) return false;
      run(s, value);
      return true;
    }],
    ["queryCommandState", "approximated", "True when the format is on, for bold, italic, underline, strikethrough, superscript and subscript.", (s, command: string) => Boolean(STATE[command] && s.state(STATE[command])?.active)],
    ["queryCommandSupported", "mapped", "True for the commands execCommand runs.", (_s, command: string) => command in COMMAND],
    ["focus", "mapped", "Focuses the editor.", (s) => { s.focus(); }],
    ["hasFocus", "approximated", "True when the focus is inside the editor.", (s) => (s.element as unknown as { matches(q: string): boolean }).matches(":focus-within")],
    ["destroy", "mapped", "Takes the editor down and puts the host back.", (s) => { s.destroy(); }],
    ["remove", "mapped", "Takes the editor down and puts the host back.", (s) => { s.destroy(); }],
    ["getBody", "approximated", "The editor's element (the content lives in the same page, not in a frame).", (s) => s.element],
    ["getElement", "approximated", "The editor's element.", (s) => s.element],
    ["getContainer", "approximated", "The editor's element.", (s) => s.element],
    ["getContentAreaContainer", "approximated", "The editor's element.", (s) => s.element],
    ["getDoc", "approximated", "The page's document.", (s) => s.element.ownerDocument],
    ["getWin", "approximated", "The page's window.", (s) => s.element.ownerDocument.defaultView],
    ["hide", "mapped", "Hides the editor.", (s) => { s.element.hidden = true; }],
    ["show", "mapped", "Shows the editor.", (s) => { s.element.hidden = false; }],
    ["isHidden", "mapped", "True when the editor is hidden.", (s) => s.element.hidden],
    ["translate", "approximated", "Returns the text as it is: the interface's own texts are translated through its language setting.", (_s, text: string) => text],
    ["isDirty", "approximated", "Always false: changes are not tracked against a saved state.", () => false],
  ];

  const methods: MethodEntry[] = [
    ...explicitMethods,
    ...classify(words(documented.methods), explicitMethods.map((r) => r[0]), [
      [/^(setDirty|announce|nodeChanged|setProgressState|addVisual|hasPlugin|hasEditableRoot|setEditableRoot|hasEventListeners|uploadImages|convertURL|getParam)$/, "ignored", "No counterpart: nothing to track, show or look up here."],
      [/^(on|off|once)$/, "ignored", "Handled by the instance's own event methods."],
      [/^properties\./, "refused", "A property of TinyMCE's own objects (DOM utilities, selection, formatter, undo manager, schema, windows); this editor has none. Use the element, the selection and our commands."],
      [/./, "refused", "Works on TinyMCE's own objects, command registry or lifecycle (register a command, a shortcut, a handler; render, load, save). Use a plugin for behavior."],
    ]),
  ];

  const detail = (_d: unknown, s: Surface): unknown[] => [{ target: s.element }];

  const events: EventEntry[] = [
    ["init", "mapped", "The editor is built and usable.", "ready", detail],
    ["Change", "mapped", "Sent after each edit.", "change", detail],
    ["input", "approximated", "Sent after each edit (not each keystroke).", "change", detail],
    ["focus", "mapped", "The editor gained the focus.", "focus", detail],
    ["blur", "mapped", "The editor lost the focus.", "blur", detail],
    ["SelectionChange", "approximated", "Sent when the selection moves.", "selection", detail],
    ["NodeChange", "approximated", "Sent when the selection moves.", "selection", detail],
    ...classify(documented.events.split(" "), ["init", "Change", "input", "focus", "blur", "SelectionChange", "NodeChange"], [
      [/^(beforeinput|click|compositionend|compositionstart|compositionupdate|contextmenu|copy|cut|dblclick|drag.*|drop|focusin|focusout|keydown|keypress|keyup|mouse.*|paste|reset|submit|touch.*|wheel)$/, "refused", "A browser event: listen on the instance's `element` for it."],
      [/./, "ignored", "No counterpart: the editor has no such step (or a plugin of it)."],
    ]),
  ];

  return defineCompat({ product: "TinyMCE", version: documented.version, source: "the editor, events, command and options pages of the TinyMCE 8 documentation", options, methods, events });
}

/** TinyMCE 8, as a compatibility package: `compat.mount(host, init)`. */
export const compat = /* @__PURE__ */ build();
