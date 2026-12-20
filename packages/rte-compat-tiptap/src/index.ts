// A page that uses Tiptap can move to this editor in steps: `compat.mount(host, options)` builds our editor from the options the page passes to `new Editor(options)`,
// and the instance answers the editor's methods (`instance.getHTML()`, `instance.commands.toggleBold()`, `instance.chain().focus().toggleBold().run()`) and events.
// Every editor option, method, property, event and command the Tiptap documentation lists has a row, with what it comes to here.
import { classify, defineCompat, words, type EventEntry, type Instance, type MethodEntry, type OptionEntry, type Surface } from "@rathkit/rte-compat-core";
import { documented } from "./documented.ts";

type Command = (s: Surface, ...args: any[]) => void;


// The table is built inside one function, so a page that imports the package without using `compat` carries none of it.
function build() {
  /** Turns a format on or off, whichever it is not. */
  const setTo = (command: string, on: boolean): Command => (s) => { if (Boolean(s.state(command)?.active) !== on) s.run(command); };

  const toggle = (command: string, argument?: unknown): Command => (s) => { s.run(command, argument); };

  /** The commands that have a counterpart, by Tiptap's name. */
  const COMMANDS: Record<string, [Command, string]> = {
    setBold: [setTo("format.bold", true), "Turns bold on."], toggleBold: [toggle("format.bold"), "Toggles bold."], unsetBold: [setTo("format.bold", false), "Turns bold off."],
    setItalic: [setTo("format.italic", true), "Turns italic on."], toggleItalic: [toggle("format.italic"), "Toggles italic."], unsetItalic: [setTo("format.italic", false), "Turns italic off."],
    setStrike: [setTo("format.strike", true), "Turns strikethrough on."], toggleStrike: [toggle("format.strike"), "Toggles strikethrough."], unsetStrike: [setTo("format.strike", false), "Turns strikethrough off."],
    setCode: [setTo("format.code", true), "Turns inline code on."], toggleCode: [toggle("format.code"), "Toggles inline code."], unsetCode: [setTo("format.code", false), "Turns inline code off."],
    setUnderline: [setTo("format.underline", true), "Turns underline on."], toggleUnderline: [toggle("format.underline"), "Toggles underline."], unsetUnderline: [setTo("format.underline", false), "Turns underline off."],
    setLink: [(s, a: { href: string; target?: string }) => { s.run("link.set", { href: a.href, newTab: a.target === "_blank" }); }, "Sets a link on the selection."],
    toggleLink: [(s, a: { href: string; target?: string }) => { s.run("link.set", { href: a.href, newTab: a.target === "_blank" }); }, "Sets a link on the selection (it does not toggle one off: use unsetLink)."],
    unsetLink: [toggle("link.remove"), "Removes the link."],
    setHeading: [(s, a: { level: number }) => { s.run("block.heading", a.level); }, "Makes the block a heading of the level."],
    toggleHeading: [(s, a: { level: number }) => { s.run("block.heading", a.level); }, "Makes the block a heading of the level."],
    setParagraph: [toggle("block.paragraph"), "Makes the block a paragraph."],
    setBlockquote: [toggle("block.quote"), "Wraps the block in a quote."], toggleBlockquote: [toggle("block.quote"), "Toggles the quote."], unsetBlockquote: [toggle("block.paragraph"), "Makes the block a paragraph."],
    toggleBulletList: [toggle("list.bulleted"), "Toggles a bulleted list."], toggleOrderedList: [toggle("list.numbered"), "Toggles a numbered list."],
    setCodeBlock: [toggle("block.code"), "Makes the block a code block."], toggleCodeBlock: [toggle("block.code"), "Toggles the code block."],
    setHorizontalRule: [toggle("block.rule"), "Inserts a horizontal rule."], setHardBreak: [toggle("text.insert", { text: "\n" }), "Inserts a line break."],
    setTextAlign: [(s, a: string) => { s.run("block.align", a); }, "Aligns the paragraphs."], toggleTextAlign: [(s, a: string) => { s.run("block.align", a); }, "Aligns the paragraphs."], unsetTextAlign: [toggle("block.align", "left"), "Aligns the paragraphs left."],
    undo: [toggle("history.undo"), "Undoes the last step."], redo: [toggle("history.redo"), "Redoes the last undone step."],
    clearContent: [(s) => { s.setHtml(""); }, "Empties the document."], setContent: [(s, html: string) => { s.setHtml(String(html)); }, "Replaces the document with HTML (JSON content is not read)."],
    focus: [(s) => { s.focus(); }, "Focuses the editor (a position argument is not used)."], blur: [(s) => { s.blur(); }, "Takes the focus off."],
    insertContent: [(s, c: unknown) => { if (typeof c !== "string") throw new Error("Tiptap insertContent takes HTML here, not a node object."); s.run("text.insert", { text: c }); }, "Types the text at the caret (HTML is typed as text)."],
    selectAll: [toggle("selection.all"), "Selects the whole document."],
    sinkListItem: [toggle("block.indent"), "Indents the list item."], liftListItem: [toggle("block.outdent"), "Outdents the list item."],
    clearNodes: [toggle("block.paragraph"), "Makes the block a paragraph."], unsetAllMarks: [toggle("format.clear"), "Takes off the formatting of the selection."],
  };

  /** A chain: each command is queued, and `run` does them in order. Every call returns the chain. */
  function chainOf(instance: Instance): Record<string, unknown> {
    const queue: [string, unknown[]][] = [];
    const chain: Record<string, unknown> = new Proxy({}, {
      get: (_t, key: string) => {
        if (key === "run") return () => { for (const [name, args] of queue) (instance as any).commands[name](...args); return true; };
        return (...args: unknown[]) => { queue.push([key, args]); return chain; };
      },
    });
    return chain;
  }

  const callback = (name: string): OptionEntry => [name, "mapped", "Called with the same name as the editor's own event of that name (see the events below).", (v, p) => { if (typeof v === "function") (p.on[name.replace(/^on(.)/, (_m, c: string) => c.toLowerCase())] ??= []).push(v as never); }];

  const explicitOptions: OptionEntry[] = [
    ["content", "mapped", "The starting HTML (a JSON document is refused).", (v, p) => { if (typeof v !== "string") throw new Error("Tiptap content must be an HTML string here, not a JSON document."); p.html = v; }],
    ["editable", "mapped", "False makes the editor read-only.", (v, p) => { p.readOnly = v === false; }],
    ["autofocus", "mapped", "Focuses the editor once it is built (the position is not used).", (v, p) => { p.autofocus = v !== false && v !== null; }],
    ["extensions", "ignored", "Features come from the plugins you add, not from a list of extension objects; the formats of the starter kit are all built in. The options an extension takes (heading levels, link protocols, placeholder text, alignments) are set on the interface or the content policy.", () => undefined],
    ...["onCreate", "onUpdate", "onSelectionUpdate", "onFocus", "onBlur"].map(callback),
  ];

  const options: OptionEntry[] = [
    ...explicitOptions,
    ...classify(words(documented.options), explicitOptions.map((r) => r[0]), [
      [/^(editorProps|parseOptions|schemaSpec|coreExtensionOptions|enableExtensionDispatchTransaction)$/, "refused", "Passes straight to ProseMirror's own objects, which this editor does not have."],
      [/^(onBeforeCreate|onTransaction|onDestroy|onPaste|onDrop|onDelete|onContentError)$/, "refused", "The event has no counterpart (see the events below)."],
      [/^(enableInputRules|enablePasteRules|injectCSS|injectNonce|textDirection|element)$/, "ignored", "No counterpart: the editor's typing shortcuts, styles and direction follow its own settings; `mount` takes the host."],
      [/./, "ignored", "Accepted, with no effect here."],
    ]),
  ];

  const explicitMethods: MethodEntry[] = [
    ["getHTML", "mapped", "The document as HTML.", (s) => s.html()],
    ["getText", "approximated", "The text, a newline after each block (the separator option is not used).", (s) => s.text()],
    ["destroy", "mapped", "Takes the editor down and puts the host back.", (s) => { s.destroy(); }],
    ["setEditable", "mapped", "Makes the editor editable or read-only.", (s, editable: boolean) => { s.setReadOnly(!editable); }],
    ["isEditable", "approximated", "Call it (isEditable()) to read whether the editor is editable.", (s) => !s.element.hasAttribute("readonly")],
    ["isEmpty", "approximated", "Call it (isEmpty()) to read whether the text is blank.", (s) => s.text().trim() === ""],
    ["isFocused", "approximated", "Call it (isFocused()) to read whether the editor has the focus.", (s) => (s.element as unknown as { matches(selector: string): boolean }).matches(":focus-within")],
    ["isDestroyed", "approximated", "Call it (isDestroyed()) to read whether the editor has been taken down.", (s) => !s.element.isConnected],
    ["isActive", "approximated", "Whether a format is on, for bold, italic, strike, code, underline, link, headings, quotes and lists.", (s, name: string, attrs?: { level?: number }) => {
      const id = ({ bold: "format.bold", italic: "format.italic", strike: "format.strike", code: "format.code", underline: "format.underline", link: "link.set", blockquote: "block.quote", codeBlock: "block.code", bulletList: "list.bulleted", orderedList: "list.numbered" } as Record<string, string>)[name];
      if (name === "heading") return Boolean(s.state("block.heading")?.active) && (attrs?.level === undefined || s.state("block.heading")?.value === attrs.level);
      if (!id) throw new Error(`Tiptap isActive("${name}") has no counterpart here.`);
      return Boolean(s.state(id)?.active);
    }],
    ["chain", "mapped", "Queues commands and runs them in order: chain().focus().toggleBold().run().", function () { return chainOf(this); }],
    ["can", "approximated", "Answers true for a command that exists here (the command is not tried first): can().toggleBold().", function () {
      return new Proxy({}, { get: (_t, key: string) => () => typeof (this as any).commands?.[key] === "function" });
    }],
    ...Object.entries(COMMANDS).map(([name, [fn, note]]): MethodEntry => [`commands.${name}`, "mapped", note, (s, ...a) => { fn(s, ...a); return true; }]),
  ];

  const taken = explicitMethods.map((r) => r[0]);

  const methods: MethodEntry[] = [
    ...explicitMethods,
    ...classify(words(documented.methods), taken, [
      [/^(getJSON|getAttributes|registerPlugin|unregisterPlugin|setOptions|mount|unmount|isCapturingTransaction|setTextDirection|unsetTextDirection)$/, "refused", "Works on ProseMirror's document, plugins or options objects, which this editor does not have. Use the HTML, the commands and the plugin guide."],
      [/^commands\.(setMark|toggleMark|unsetMark|extendMarkRange|setNode|toggleNode|toggleWrap|updateAttributes|resetAttributes|wrapInList|toggleList|deleteNode|insertContentAt|insertDefaultBlock)$/, "refused", "Takes a mark or node type name from Tiptap's schema. Run the format by its own command."],
      [/^commands\.(joinBackward|joinForward|lift|liftEmptyBlock|newlineInCode|exitCode|splitBlock|splitListItem|createParagraphNear|undoInputRule|selectNodeBackward|selectNodeForward|selectParentNode|setNodeSelection|setTextSelection|deleteRange|deleteSelection|enter|keyboardShortcut|scrollIntoView)$/, "ignored", "Editing keys the editor already handles itself; there is nothing to call."],
      [/./, "refused", "No counterpart."],
    ]),
  ];

  const payload = (detail: unknown, surface: Surface): unknown[] => [{ editor: surface.element, ...(detail as object) }];

  const events: EventEntry[] = [
    ["create", "mapped", "The editor is built and usable.", "ready", payload],
    ["update", "mapped", "Sent after each edit.", "change", payload],
    ["selectionUpdate", "approximated", "Sent when the selection moves.", "selection", payload],
    ["focus", "mapped", "The editor gained the focus.", "focus", payload],
    ["blur", "mapped", "The editor lost the focus.", "blur", payload],
    ...classify(words(documented.events), ["create", "update", "selectionUpdate", "focus", "blur"], [
      [/^(transaction|paste|drop|delete|contentError|beforeCreate)$/, "refused", "Describes ProseMirror's transactions or slices, which this editor does not have; listen for the change or the browser's own event on the element."],
      [/./, "ignored", "No counterpart."],
    ]),
  ];

  return defineCompat({ product: "Tiptap", version: documented.version, source: "the editor, events, commands and extension pages of the Tiptap documentation", options, methods, events, dotted: true });
}

/** Tiptap (v3-era documentation), as a compatibility package: `compat.mount(host, tiptapOptions)`. */
export const compat = /* @__PURE__ */ build();
