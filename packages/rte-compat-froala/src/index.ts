// A page that uses Froala Editor can move to this editor in steps: `compat.mount(host, options)` builds our editor from the options the page gives the editor, and the instance answers the editor's
// methods (`instance.html.get()`, `instance.commands.bold()`, `instance.edit.off()`) and events (`instance.on("contentChanged", fn)`). Every option, method and event the Froala documentation pages
// list has a row, with what it comes to here.
import { classify, defineCompat, layoutFrom, words, type EventEntry, type MethodEntry, type OptionEntry, type Surface } from "@rathkit/rte-compat-core";
import { documented } from "./documented.ts";


// The table is built inside one function, so a page that imports the package without using `compat` carries none of it.
function build() {
  const BUTTONS: Record<string, string | null> = {
    undo: "undo", redo: "redo", bold: "bold", italic: "italic", underline: "underline", strikeThrough: "strike", subscript: "subscript", superscript: "superscript", paragraphFormat: "block",
    formatOL: "list-numbered", formatUL: "list-bulleted", outdent: "outdent", indent: "indent", insertLink: "link", insertImage: "image", insertTable: "table", quote: "quote",
    html: "source", clearFormatting: "clear-format", insertHR: "rule", fontFamily: null, fontSize: null, textColor: null, backgroundColor: null, alignLeft: null, alignCenter: null, alignRight: null,
    alignJustify: null, align: null, lineHeight: null, insertVideo: null, insertFile: null, emoticons: null, specialCharacters: null, fullscreen: null, print: null, help: null, selectAll: null,
    paragraphStyle: null, inlineStyle: null, inlineClass: null, embedly: null, markdown: null, trackChanges: null, find: null, findAndReplace: null, spellChecker: null, getPDF: null,
  };

  /** The layout of Froala's toolbar buttons: a list (with `|` splitting groups) or an object of groups with a `buttons` list each. */
  function layoutOf(value: unknown): string | undefined {
    const groups: string[][] = [];
    if (Array.isArray(value)) {
      let current: string[] = [];
      for (const item of value) { if (item === "|") { groups.push(current); current = []; } else if (typeof item === "string") current.push(item); }
      groups.push(current);
    } else if (value && typeof value === "object") {
      for (const group of Object.values(value as Record<string, { buttons?: unknown }>)) if (Array.isArray(group?.buttons)) groups.push(group.buttons.filter((b): b is string => typeof b === "string"));
    } else return undefined;
    return layoutFrom(groups, BUTTONS).layout;
  }

  const explicitOptions: OptionEntry[] = [
    ["placeholderText", "mapped", "The hint shown while the editor is empty.", (v, p) => { p.placeholder = String(v); }],
    ["toolbarButtons", "approximated", "The buttons become our toolbar layout, group by group; buttons with no item of ours (fonts, colors, alignment, video, files) are left out.", (v, p) => { const l = layoutOf(v); if (l !== undefined) p.layout = l; }],
    ["toolbarInline", "approximated", "True removes the fixed toolbar and shows the selection toolbar.", (v, p) => { if (v) { p.layout = false; p.ui["selection-toolbar"] = ""; } }],
    ["toolbarSticky", "mapped", "Keeps the toolbar in view while the page scrolls.", (v, p) => { p.sticky = Boolean(v); }],
    ["autofocus", "mapped", "Focuses the editor once it is built.", (v, p) => { p.autofocus = Boolean(v); }],
    ["spellcheck", "mapped", "Turns the browser's spell checking on or off.", (v, p) => { p.spellcheck = Boolean(v); }],
    ["charCounterMax", "approximated", "The most characters the editor takes (when above zero).", (v, p) => { if (Number(v) > 0) p.maxlength = Number(v); }],
    ["events", "mapped", "Each handler is registered as a listener on the instance (see the events below for which are sent).", (v, p) => {
      if (v && typeof v === "object") for (const [k, fn] of Object.entries(v)) if (typeof fn === "function") (p.on[k] ??= []).push(fn as never);
    }],
  ];

  const options: OptionEntry[] = [
    ...explicitOptions,
    ...classify(words(documented.options), explicitOptions.map((r) => r[0]), [
      [/^(height|heightMin|heightMax|width|zIndex|toolbarStickyOffset|toolbarBottom|toolbarContainer|scrollableContainer|editorClass|iframe.*)$/, "ignored", "Size and placement follow the host and CSS: set the height, width and stacking on the host."],
      [/^(toolbarButtons(MD|SM|XS)|toolbarVisibleWithoutSelection|toolbarResponsiveToEditor|toolbarButtonsEnabledOnEditorOff|selectionActionButtons|.*Buttons|.*Step)$/, "ignored", "Buttons of the popups and the other screen sizes: the interface has its own popups and one responsive layout."],
      [/^(htmlAllowedTags|htmlAllowedAttrs|htmlAllowedEmptyTags|htmlAllowedStyleProps|htmlRemoveTags|htmlDoNotWrapTags|htmlAllowComments|htmlSimpleAmpersand|htmlUntouched|htmlExecuteScripts|htmlIgnoreCSSProperties|pasteDeniedTags|pasteDeniedAttrs|pasteAllowedStyleProps|wordDeniedTags|wordDeniedAttrs|wordAllowedStyleProps|DOMPurify|entities)$/, "refused", "A list of tags, attributes or styles to keep or drop. What the content keeps is set through the content policy, not by these lists."],
      [/^(collabConfig.*|aiAssist.*|aiChat.*|aiImprove.*|aiSpeech.*|aiSupplementalTermsAccepted|inlineSuggestions.*|accessibilityChecker.*|codoxOptions|app|docId|username|apiKey|editor|autoStart|filestackOptions.*|filerobotOptions|FilerobotImageEditor|embedly.*|importFromWord.*|export.*|wordExportFileName|track.*|showChangesEnabled|trackChangesEnabled|html2pdf|tui|imageTUIOptions)$/, "refused", "A feature that needs Froala's own plugins or services; there is no counterpart."],
      [/^(.*Upload.*|.*ToS3|.*ToAzure|file(MaxSize|AllowedTypes)|image(MaxSize|AllowedTypes)|video(MaxSize|AllowedTypes)|request.*|imageManager.*|filesManager.*|saveURL|save.*)$/, "ignored", "Uploads go through the upload hooks of the image feature, and saving is the page's own (see UPLOADS.md)."],
      [/./, "ignored", "Accepted, with no effect here."],
    ]),
  ];

  const run = (command: string, argument?: unknown): ((s: Surface) => void) => (s) => { s.run(command, argument); };

  const commands: [string, string, string][] = [
    ["bold", "format.bold", "Toggles bold."], ["italic", "format.italic", "Toggles italic."], ["underline", "format.underline", "Toggles underline."], ["strikeThrough", "format.strike", "Toggles strikethrough."],
    ["subscript", "format.subscript", "Toggles subscript."], ["superscript", "format.superscript", "Toggles superscript."], ["clearFormatting", "format.clear", "Takes off the formatting of the selection."],
    ["indent", "block.indent", "Indents the paragraphs."], ["outdent", "block.outdent", "Outdents the paragraphs."], ["insertHR", "block.rule", "Inserts a horizontal rule."],
    ["undo", "history.undo", "Undoes the last step."], ["redo", "history.redo", "Redoes the last undone step."], ["selectAll", "selection.all", "Selects the whole document."],
  ];

  const FORMAT_TAGS: Record<string, string> = { b: "format.bold", strong: "format.bold", i: "format.italic", em: "format.italic", u: "format.underline", s: "format.strike", strike: "format.strike", sub: "format.subscript", sup: "format.superscript", code: "format.code", blockquote: "block.quote" };

  const explicitMethods: MethodEntry[] = [
    ...commands.map(([name, id, note]): MethodEntry => [`commands.${name}`, "mapped", note, run(id)]),
    ["html.get", "mapped", "The document as HTML.", (s) => s.html()],
    ["html.set", "mapped", "Replaces the document with the HTML; the history starts again.", (s, html: string) => { s.setHtml(String(html)); }],
    ["html.insert", "approximated", "Types the content at the caret; HTML is typed as text.", (s, html: string) => { s.run("text.insert", { text: String(html) }); }],
    ["destroy", "mapped", "Takes the editor down and puts the host back.", (s) => { s.destroy(); }],
    ["edit.on", "mapped", "Makes the editor editable.", (s) => { s.setReadOnly(false); }],
    ["edit.off", "mapped", "Makes the editor read-only.", (s) => { s.setReadOnly(true); }],
    ["edit.isDisabled", "mapped", "True when the editor is read-only.", (s) => s.element.hasAttribute("readonly")],
    ["events.focus", "mapped", "Focuses the editor.", (s) => { s.focus(); }],
    ["core.isEmpty", "approximated", "True when the text is blank.", (s) => s.text().trim() === ""],
    ["charCounter.count", "approximated", "The number of characters in the text.", (s) => s.text().replace(/\n/g, "").length],
    ["wordCounter.wordCount", "approximated", "The number of words in the text.", (s) => s.text().split(/\s+/).filter(Boolean).length],
    ["link.insert", "approximated", "Sets a link on the selection (the text and the attributes other than the new-tab target are not used).", (s, href: string, _text?: string, attrs?: { target?: string }) => { s.run("link.set", { href: String(href), newTab: attrs?.target === "_blank" }); }],
    ["link.remove", "mapped", "Removes the link.", run("link.remove")],
    ["image.insertByURL", "mapped", "Inserts an image from its address.", (s, url: string) => { s.run("image.insert", { src: url, alt: "" }); }],
    ["format.toggle", "approximated", "Toggles bold, italic, underline, strikethrough, subscript, superscript, code or a quote by its tag.", (s, tag: string) => {
      const id = FORMAT_TAGS[tag.toLowerCase()];
      if (!id) throw new Error(`Froala format "${tag}" has no counterpart here.`);
      s.run(id);
    }],
    ["lists.format", "mapped", "Makes a numbered (OL) or bulleted (UL) list.", (s, tag: string) => { s.run(tag.toUpperCase() === "OL" ? "list.numbered" : "list.bulleted"); }],
    ["paragraphFormat.apply", "approximated", "Sets the block to a paragraph (N or p) or a heading (h1 to h6).", (s, value: string) => { const m = /^h([1-6])$/i.exec(value); if (m) s.run("block.heading", Number(m[1])); else s.run("block.paragraph"); }],
    ["align.apply", "mapped", "Aligns the paragraphs left, center, right or justify.", (s, value: string) => { s.run("block.align", value); }],
    ["colors.text", "mapped", "Sets the text color of the selection.", (s, color: string) => { s.run("format.color", color); }],
    ["colors.background", "mapped", "Sets the highlight color of the selection.", (s, color: string) => { s.run("format.background", color); }],
    ["quote.apply", "approximated", "Wraps the block in a quote (the level is not used).", run("block.quote")],
    ["codeView.isActive", "approximated", "Always false: the source view is a toolbar item of the interface.", () => false],
    ["codeView.get", "approximated", "The document as HTML.", (s) => s.html()],
    ["selection.text", "approximated", "Not available as a position-free call: returns the text of the document.", (s) => s.text()],
  ];

  const methods: MethodEntry[] = [
    ...explicitMethods,
    ...classify(words(documented.methods), explicitMethods.map((r) => r[0]), [
      [/^(popups|modals|button|toolbar|tooltip|position|toast|dockPanel|markers|size|snapshot|keys|helpers|language|modals|embedly|editInPopup|placeholder|fullscreen)\./, "ignored", "No counterpart: the interface shows and positions its own popups, buttons, toolbars and tooltips, and this editor keeps selection and snapshots itself."],
      [/^(undo|spellChecker|track_changes|markdown|collaborative|accessibilityChecker|aiAssist|aiChatAssistant|aiImproveWriting|importFromWord|filerobot.*|FroalaEditor\..*)/, "refused", "A feature that needs Froala's own plugins or services; there is no counterpart (the history is the editor's own: use the undo and redo commands)."],
      [/^(selection|node|cursor|clean|core|events|format|link|image|video|file|table|html|lists|inlineStyle|inlineClass|paragraphStyle|quote|emoticons|codeSnippet|save|paintFormat|fontFamily|fontSize|lineHeight|forms|draggable|imageManager|findReplace|word|commands)\./, "refused", "Works on Froala's nodes, selection markers or its plugin objects. Use the HTML, the selection and our commands."],
      [/./, "refused", "No counterpart."],
    ]),
  ];

  const detail = (): unknown[] => [];

  const explicitEvents: EventEntry[] = [
    ["initialized", "mapped", "The editor is built and usable.", "ready", detail],
    ["contentChanged", "mapped", "Sent after each edit.", "change", detail],
    ["focus", "mapped", "The editor gained the focus.", "focus", detail],
    ["blur", "mapped", "The editor lost the focus.", "blur", detail],
    ["input", "approximated", "Sent after each edit (not each keystroke).", "change", detail],
  ];

  const events: EventEntry[] = [
    ...explicitEvents,
    ...classify(words(documented.events), explicitEvents.map((r) => r[0]), [
      [/^(click|drop|keydown|keypress|keyup|mousedown|mouseup|touchend|touchstart|shortcut|paste\..*|drop\..*|window\..*)$/, "refused", "A browser event or the editor's own input handling: listen for the browser event on the instance's `element`."],
      [/./, "ignored", "No counterpart: the editor has no such step, or it belongs to a plugin of Froala that is not here."],
    ]),
  ];

  return defineCompat({ product: "Froala Editor", version: documented.version, source: "the options, methods and events pages of the Froala Editor documentation", options, methods, events, dotted: true });
}

/** Froala Editor 5.6, as a compatibility package: `compat.mount(host, options)`. */
export const compat = /* @__PURE__ */ build();
