// A page that uses Lexical can move to this editor in steps: `compat.mount(host, config)` builds our editor from the configuration the page gives `createEditor` and the
// composer, and the instance answers the editor's `focus`, `blur`, `setEditable`, `isEditable`, `getRootElement`, `dispatchCommand` for the common commands, and the
// `register...Listener` calls for updates, text and the editable state. Every createEditor argument, plugin prop and editor method the Lexical documentation lists has a row,
// with what it comes to here.
import { classify, defineCompat, words, type EventEntry, type Instance, type MethodEntry, type OptionEntry, type Surface } from "@rathkit/rte-compat-core";
import { documented } from "./documented.ts";


// The table is built inside one function, so a page that imports the package without using `compat` carries none of it.
function build() {
  /** The registered command a Lexical command stands for: a name, or an object made by createCommand with the name as its type. */
  const nameOf = (command: unknown): string => (typeof command === "string" ? command : String((command as { type?: unknown } | null)?.type ?? ""));

  const FORMATS: Record<string, string> = { bold: "format.bold", italic: "format.italic", underline: "format.underline", strikethrough: "format.strike", code: "format.code", subscript: "format.subscript", superscript: "format.superscript" };

  /** What each supported command does; the result tells whether the command was handled. */
  const COMMANDS: Record<string, (s: Surface, payload: unknown) => void> = {
    FORMAT_TEXT_COMMAND: (s, p) => { const id = FORMATS[String(p)]; if (!id) throw new Error(`Lexical text format "${String(p)}" has no counterpart here.`); s.run(id); },
    INDENT_CONTENT_COMMAND: (s) => { s.run("block.indent"); },
    OUTDENT_CONTENT_COMMAND: (s) => { s.run("block.outdent"); },
    INSERT_UNORDERED_LIST_COMMAND: (s) => { s.run("list.bulleted"); },
    INSERT_ORDERED_LIST_COMMAND: (s) => { s.run("list.numbered"); },
    INSERT_CHECK_LIST_COMMAND: (s) => { s.run("list.checklist"); },
    REMOVE_LIST_COMMAND: (s) => { s.run("block.paragraph"); },
    INSERT_HORIZONTAL_RULE_COMMAND: (s) => { s.run("block.rule"); },
    TOGGLE_LINK_COMMAND: (s, p) => {
      if (p === null || p === undefined) { s.run("link.remove"); return; }
      const href = typeof p === "string" ? p : String((p as { url?: unknown }).url ?? "");
      s.run("link.set", { href, newTab: (p as { target?: string }).target === "_blank" });
    },
    UNDO_COMMAND: (s) => { s.run("history.undo"); },
    REDO_COMMAND: (s) => { s.run("history.redo"); },
    CLEAR_EDITOR_COMMAND: (s) => { s.setHtml(""); },
    CLEAR_HISTORY_COMMAND: (s) => { s.setHtml(s.html()); },
    SELECT_ALL_COMMAND: (s) => { s.run("selection.all"); },
  };

  const explicitOptions: OptionEntry[] = [
    ["editable", "mapped", "False makes the editor read-only.", (v, p) => { p.readOnly = v === false; }],
    ["placeholder", "mapped", "The hint shown while the editor is empty (a function that renders one is not used).", (v, p) => { if (typeof v === "string") p.placeholder = v; }],
    ["aria-placeholder", "mapped", "The hint shown while the editor is empty.", (v, p) => { p.placeholder = String(v); }],
    ["defaultSelection", "approximated", "Focuses the editor once it is built (at the end or the start is not chosen).", (v, p) => { p.autofocus = v !== undefined; }],
    ["maxLength", "mapped", "The most characters the editor takes.", (v, p) => { p.maxlength = Number(v); }],
    ["onChange", "approximated", "Called after each edit with an object that has the text (not Lexical's editor state).", (v, p) => { if (typeof v === "function") (p.on.update ??= []).push(v as never); }],
  ];

  const options: OptionEntry[] = [
    ...explicitOptions,
    ...classify(words(documented.options), explicitOptions.map((r) => r[0]), [
      [/^(nodes|\$initialEditorState|editorState|html|dom|parentEditor|disableEvents)$/, "refused", "Registers node classes or builds the state from Lexical's own objects. The content is HTML: set it with the element's value, and add formats through a plugin."],
      [/^(onError|onWarn)$/, "ignored", "Errors surface as the browser's own; there is no error boundary to hand them to."],
      [/./, "ignored", "Accepted, with no effect here (styles come from CSS, and the other settings follow the editor's own)."],
    ]),
  ];

  const listener = (event: string, note: string): MethodEntry => [`register${event === "update" ? "Update" : event === "textContent" ? "TextContent" : "Editable"}Listener`, "approximated", note, function (this: Instance, _s, fn: (...a: any[]) => void) {
    this.on(event, fn);
    return () => { this.off(event, fn); };
  }];

  const explicitMethods: MethodEntry[] = [
    ["focus", "mapped", "Focuses the editor, then calls the callback.", (s, done?: () => void) => { s.focus(); done?.(); }],
    ["blur", "mapped", "Takes the focus off.", (s) => { s.blur(); }],
    ["setEditable", "mapped", "Makes the editor editable or read-only.", (s, editable: boolean) => { s.setReadOnly(!editable); }],
    ["isEditable", "mapped", "True when the editor is editable.", (s) => !s.element.hasAttribute("readonly")],
    ["getRootElement", "approximated", "The editor's element.", (s) => s.element],
    ["isComposing", "approximated", "Always false: composition is handled inside the editor.", () => false],
    ["dispatchCommand", "approximated", "Runs the common commands (format text, indent, outdent, lists, rule, link, undo, redo, clear, select all); true when handled, false for others.", (s, command: unknown, payload?: unknown) => {
      const run = COMMANDS[nameOf(command)];
      if (!run) return false;
      run(s, payload);
      return true;
    }],
    listener("update", "Calls the function after each edit with an object that has the text; returns the function that stops it."),
    listener("textContent", "Calls the function with the text after each edit; returns the function that stops it."),
    listener("editable", "Not sent: the editable state changes through setEditable, which the page called itself; returns a function that stops it."),
  ];

  const methods: MethodEntry[] = [
    ...explicitMethods,
    ...classify(words(documented.methods), explicitMethods.map((r) => r[0]), [
      [/^(update|read|getEditorState|setEditorState|parseEditorState|toJSON)$/, "refused", "Works on Lexical's editor state. The HTML is the content: read it from the element's value, and change it with our commands."],
      [/^(register(Mutation|Decorator|Root|Command|NodeTransform|LexicalTextEntity)(Listener|)|createCommand|buildEditorFromExtensions)$/, "refused", "Needs Lexical's node classes, registry or extensions. Add behavior with a plugin (see the plugin guide)."],
      [/^\$/, "refused", "Reads or builds Lexical's node tree inside an update, which this editor does not have."],
      [/./, "refused", "No counterpart."],
    ]),
  ];

  const payload = (_d: unknown, s: Surface): unknown[] => [{ editorState: { text: s.text(), toJSON: () => { throw new Error("Lexical editor state JSON has no counterpart here: read the HTML from the element."); } }, tags: new Set<string>() }];

  const events: EventEntry[] = [
    ["update", "approximated", "Sent after each edit.", "change", payload],
    ["textContent", "mapped", "Sent after each edit with the text.", "change", (_d, s) => [s.text()]],
    ["editable", "refused", "The editable state is changed by the page itself, through setEditable."],
  ];

  return defineCompat({ product: "Lexical", version: documented.version, source: "the concept, React and plugin pages of the Lexical documentation", options, methods, events, dotted: true });
}

/** Lexical (documentation of 2026-12), as a compatibility package: `compat.mount(host, config)`. */
export const compat = /* @__PURE__ */ build();
