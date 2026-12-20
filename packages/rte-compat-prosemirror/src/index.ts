// A page that uses ProseMirror can move to this editor in steps: `compat.mount(host, props)` builds our editor from the props the page gives the editor view (the text of the state's
// document is the starting content), and the instance answers the view's `focus`, `hasFocus`, `destroy` and the commands the page runs with its keymaps and menus: `toggleMark`, `setBlockType`,
// `wrapIn`, `wrapInList`, `liftListItem`, `sinkListItem`, `lift`, `undo`, `redo`, `selectAll`. A command here is the usual function of the state and a dispatch function: it runs when it is given a
// dispatch function, and says whether it applies. Every view and state prop, member, command and plugin field the ProseMirror reference manual lists has a row, with what it comes to here.
import { classify, defineCompat, htmlFromText, words, type MethodEntry, type OptionEntry, type Surface } from "@rathkit/rte-compat-core";
import { documented } from "./documented.ts";

type Dispatch = ((tr: unknown) => void) | undefined;

// The table is built inside one function, so a page that imports the package without using `compat` carries none of it.
function build() {
  /** The name of a type: the name itself, or the `name` of the type object the schema made. */
  const typeName = (type: unknown): string => (typeof type === "string" ? type : String((type as { name?: unknown } | null)?.name ?? ""));

  const MARKS: Record<string, string> = { strong: "format.bold", bold: "format.bold", em: "format.italic", italic: "format.italic", code: "format.code", underline: "format.underline", strike: "format.strike", s: "format.strike", subscript: "format.subscript", superscript: "format.superscript" };

  const WRAPS: Record<string, string> = { blockquote: "block.quote", bullet_list: "list.bulleted", ordered_list: "list.numbered", bulletList: "list.bulleted", orderedList: "list.numbered" };

  /** A command in the usual form: true when it applies, and it only runs when it is given a dispatch function. */
  const command = (s: Surface, run: () => void) => (_state?: unknown, dispatch?: Dispatch): boolean => { if (dispatch) run(); return true; };

  const direct = (name: string, id: string): MethodEntry => [name, "mapped", `Runs when given a dispatch function, as the command does.`, (s, _state?: unknown, dispatch?: Dispatch) => command(s, () => { s.run(id); })(_state, dispatch)];

  const explicitOptions: OptionEntry[] = [
    ["state", "approximated", "The text of the document is the starting content, one paragraph per line; marks, node types and the selection are not read.", (v, p) => {
      const text = (v as { doc?: { textBetween?: (a: number, b: number, sep: string, leaf: string) => string; textContent?: string; content?: { size?: number } } } | undefined)?.doc;
      const out = text?.textBetween && text.content?.size !== undefined ? text.textBetween(0, text.content.size, "\n", "\n") : text?.textContent;
      if (typeof out === "string") p.html = htmlFromText(out);
    }],
    ["state.doc", "ignored", "Read through the state row.", () => undefined],
    ["editable", "mapped", "False makes the editor read-only (a function is called with no state).", (v, p) => { const value = typeof v === "function" ? (v as () => boolean)() : v; p.readOnly = value === false; }],
  ];

  const options: OptionEntry[] = [
    ...explicitOptions,
    ...classify(words(documented.options), explicitOptions.map((r) => r[0]), [
      [/^(handle.*|dispatchTransaction|createSelectionBetween|adjustSelectionFromDOM|dragCopies|transform.*|clipboard.*|domParser|nodeViews|markViews|decorations|plugins|state\.(schema|selection|storedMarks|plugins))$/, "refused", "Works on ProseMirror's own state, schema, transactions or slices, or intercepts input before the editor sees it. The editor handles keys, paste and drops itself; add behavior with a plugin and the content policy."],
      [/./, "ignored", "Accepted, with no effect here (scroll margins and the editable element's attributes follow the host and CSS)."],
    ]),
  ];

  const explicitMethods: MethodEntry[] = [
    ["view.focus", "mapped", "Focuses the editor.", (s) => { s.focus(); }],
    ["view.hasFocus", "approximated", "True when the focus is inside the editor.", (s) => (s.element as unknown as { matches(q: string): boolean }).matches(":focus-within")],
    ["view.destroy", "mapped", "Takes the editor down and puts the host back.", (s) => { s.destroy(); }],
    ["view.editable", "approximated", "Call it to read whether the editor is editable.", (s) => !s.element.hasAttribute("readonly")],
    ["view.dom", "approximated", "Call it to get the editor's element.", (s) => s.element],
    ["toggleMark", "approximated", "Makes a command that toggles bold (strong), italic (em), code, underline, strike, subscript or superscript; the attributes argument is not used.", (s, type: unknown) => {
      const id = MARKS[typeName(type)];
      if (!id) throw new Error(`ProseMirror mark "${typeName(type)}" has no counterpart here: use strong, em, code, underline, strike, subscript or superscript.`);
      return command(s, () => { s.run(id); });
    }],
    ["setBlockType", "approximated", "Makes a command that sets the block to a paragraph, a heading (the level attribute) or a code block.", (s, type: unknown, attrs?: { level?: number }) => {
      const name = typeName(type);
      return command(s, () => {
        if (name === "paragraph") s.run("block.paragraph");
        else if (name === "heading") s.run("block.heading", attrs?.level ?? 1);
        else if (name === "code_block" || name === "codeBlock") s.run("block.code");
        else throw new Error(`ProseMirror node "${name}" has no counterpart here: use paragraph, heading or code_block.`);
      });
    }],
    ["wrapIn", "approximated", "Makes a command that wraps the block in a quote or a list.", (s, type: unknown) => {
      const id = WRAPS[typeName(type)];
      if (!id) throw new Error(`ProseMirror node "${typeName(type)}" has no counterpart here: use blockquote, bullet_list or ordered_list.`);
      return command(s, () => { s.run(id); });
    }],
    ["wrapInList", "mapped", "Makes a command that makes a bulleted or numbered list.", (s, type: unknown) => {
      const id = WRAPS[typeName(type)];
      if (!id) throw new Error(`ProseMirror list "${typeName(type)}" has no counterpart here: use bullet_list or ordered_list.`);
      return command(s, () => { s.run(id); });
    }],
    ["liftListItem", "mapped", "Makes a command that outdents the list item.", (s) => command(s, () => { s.run("block.outdent"); })],
    ["sinkListItem", "mapped", "Makes a command that indents the list item.", (s) => command(s, () => { s.run("block.indent"); })],
    direct("lift", "block.outdent"), direct("undo", "history.undo"), direct("redo", "history.redo"), direct("selectAll", "selection.all"),
  ];

  const methods: MethodEntry[] = [
    ...explicitMethods,
    ...classify(words(documented.methods), explicitMethods.map((r) => r[0]), [
      [/^(view|state|tr|EditorState)\./, "refused", "Works on ProseMirror's state, transactions, positions and DOM mapping, which this editor does not have. Use the element, the selection and our commands."],
      [/^plugin\./, "refused", "A field of ProseMirror's plugin specification. Add behavior with a plugin of this editor (see the plugin guide)."],
      [/^(undoDepth|redoDepth|closeHistory|isHistoryTransaction|history|undoNoScroll|redoNoScroll)$/, "refused", "The history is the editor's own; use undo and redo."],
      [/./, "refused", "A command that edits ProseMirror's document by node and position. Run the editor's own commands, or set the HTML."],
    ]),
  ];

  return defineCompat({ product: "ProseMirror", version: documented.version, source: "the reference manual of ProseMirror", options, methods, events: [], dotted: true });
}

/** ProseMirror (reference manual of 2026-12), as a compatibility package: `compat.mount(host, props)`. */
export const compat = /* @__PURE__ */ build();
