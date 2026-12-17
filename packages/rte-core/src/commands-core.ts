// The commands every editor has, and the keys that run them. Each one is a thin wrapper over a pure editing operation.
import { alignAt, blockKindAt, changeIndent, indentAt, directionAt, setDirection, inCodeBlock, inQuote, insertRule, setAlign, setBlockType, toggleCodeBlock, toggleQuote } from "./blocks.ts";
import type { CommandDef } from "./commands.ts";
import { insertText, marksAt, rangeHasMark, removeMarks, setMark, startOf, toggleMark } from "./edit.ts";
import type { EditorSnapshot } from "./engine.ts";
import type { KeyBinding } from "./keymap.ts";
import type { UiItem, UiSlot } from "./ui.ts";
import { linkAt, linkMarkAt, linkTextAt, setLink } from "./links.ts";
import { exportInline } from "./export.ts";
import { COLOR_VALUE, MAX_INDENT, type Align, type Mark, type MarkType } from "./model.ts";
import { caret, comparePath, getContent, isCollapsed, kindAt } from "./path.ts";

type Def = CommandDef<never, unknown>;
const def = <A, V>(d: CommandDef<A, V>): Def => d as unknown as Def;

/** True when the text at the selection has the mark: all of the selected text, or the text the caret would type into. */
function hasMark(snap: EditorSnapshot, type: MarkType): boolean {
  const { doc, selection } = snap;
  if (isCollapsed(selection)) return caretMarks(snap).some((m) => m.type === type);
  return rangeHasMark(doc, selection, type);
}

/** The marks text typed at the caret takes: the ones chosen for it, else those of the text around it. */
const caretMarks = (snap: EditorSnapshot): readonly Mark[] => snap.storedMarks ?? marksAt(getContent(snap.doc, snap.selection.focus.path), snap.selection.focus.offset);

function mark(name: string, label: string, type: MarkType): Def {
  return def<void, never>({
    name, label,
    // With a range selected the mark is put on (or taken off) that text; with a caret it is chosen for the text typed next.
    run: (ctx) => {
      if (!isCollapsed(ctx.snapshot.selection)) return ctx.apply("format", (doc, sel) => toggleMark(doc, sel, { type } as never));
      const now = caretMarks(ctx.snapshot);
      return ctx.setStoredMarks(now.some((m) => m.type === type) ? now.filter((m) => m.type !== type) : [...now, { type } as Mark]);
    },
    state: (snap) => ({ active: hasMark(snap, type) }),
  });
}

/** The marks that formatting, as people mean it, covers: everything but a link, which has its own command. */
const FORMATTING: readonly MarkType[] = ["bold", "italic", "underline", "strike", "code", "sup", "sub", "highlight", "color", "background", "fontFamily", "fontSize", "class"];

/** The color of the text where the caret is (or the selection starts): "" when there is none. */
function colorAt(snap: EditorSnapshot, type: "color" | "background"): string {
  const { doc, selection } = snap;
  // For a range, the marks of its first character.
  const c = comparePath(selection.anchor.path, selection.focus.path);
  const forward = c < 0 || (c === 0 && selection.anchor.offset <= selection.focus.offset);
  const start = forward ? selection.anchor : selection.focus;
  const marks = isCollapsed(selection) ? caretMarks(snap) : marksAt(getContent(doc, start.path), start.offset + 1);
  const found = marks.find((m) => m.type === type);
  return found && "value" in found ? found.value : "";
}

/** A color for the text or its background: a color value, or nothing (or "") to take it away. With a caret it is chosen for the text typed next. */
function colorCommand(name: string, label: string, type: "color" | "background"): Def {
  return def<string | null | undefined, string>({
    name, label,
    run: (ctx, given) => {
      const value = typeof given === "string" ? given.trim().toLowerCase() : "";
      if (value !== "" && !COLOR_VALUE.test(value)) return false;
      if (!isCollapsed(ctx.snapshot.selection)) return ctx.apply("format", (doc, sel) => (value === "" ? removeMarks(doc, sel, [type]) : setMark(doc, sel, { type, value })));
      const rest = caretMarks(ctx.snapshot).filter((m) => m.type !== type);
      return ctx.setStoredMarks(value === "" ? rest : [...rest, { type, value }]);
    },
    state: (snap) => ({ value: colorAt(snap, type), active: colorAt(snap, type) !== "" }),
  });
}

/** What `link.set` takes. `text`, when given and different, replaces the words of the link; at a caret it is the words of a new link. */
interface LinkArg { readonly href: string; readonly newTab?: boolean; readonly title?: string; readonly rel?: string; readonly text?: string }
/** What `link.set` reports: the link at the selection (`href` is "" when there is none) and the words it shows (see `linkTextAt`). */
type LinkValue = { readonly [K in keyof LinkArg]-?: K extends "newTab" ? boolean : string };
// A new object only when something in it changes. The last one is kept per set of commands (so per engine), not for the module.
function linkReader(): (s: EditorSnapshot) => LinkValue {
  let last: LinkValue | undefined;
  return (s) => {
    const m = linkMarkAt(s.doc, s.selection);
    const next: LinkValue = { href: m?.href ?? "", newTab: m?.newTab === true, title: m?.title ?? "", rel: m?.rel ?? "", text: linkTextAt(s.doc, s.selection) ?? "" };
    return last && (Object.keys(next) as (keyof LinkValue)[]).every((k) => last?.[k] === next[k]) ? last : (last = next);
  };
}

export function coreCommands(): readonly Def[] {
  const linkValue = linkReader();
  return [
    def<void, never>({ name: "history.undo", label: "Undo", mutates: false, run: (ctx) => ctx.undo(), state: (s) => ({ enabled: s.canUndo }) }),
    def<void, never>({ name: "history.redo", label: "Redo", mutates: false, run: (ctx) => ctx.redo(), state: (s) => ({ enabled: s.canRedo }) }),

    mark("format.bold", "Bold", "bold"),
    mark("format.italic", "Italic", "italic"),
    mark("format.underline", "Underline", "underline"),
    mark("format.strike", "Strikethrough", "strike"),
    mark("format.code", "Code", "code"),
    mark("format.superscript", "Superscript", "sup"),
    mark("format.subscript", "Subscript", "sub"),
    mark("format.highlight", "Highlight", "highlight"),

    def<0 | 1 | 2 | 3 | 4 | 5 | 6, number>({
      name: "block.heading", label: "Heading",
      // Sets exactly this level (0 is a paragraph), so choosing the level you are already in changes nothing.
      run: (ctx, level) => ctx.apply("block", (doc, sel) => {
        const now = blockKindAt(doc, sel);
        if (level === 0 ? now?.type === "p" : now?.type === "h" && now.level === level) return { doc, selection: sel };
        return setBlockType(doc, sel, level === 0 ? { type: "p" } : { type: "h", level });
      }),
      state: (s) => {
        const kind = blockKindAt(s.doc, s.selection);
        return { enabled: kind?.type === "p" || kind?.type === "h" || kind?.type === "pre", active: kind?.type === "h", value: kind?.type === "h" ? (kind.level as number) : 0 };
      },
    }),
    def<void, never>({
      name: "block.code", label: "Code block",
      run: (ctx) => ctx.apply("block", toggleCodeBlock),
      state: (s) => {
        const kind = blockKindAt(s.doc, s.selection);
        return { enabled: kind?.type === "p" || kind?.type === "h" || kind?.type === "pre", active: inCodeBlock(s.doc, s.selection) };
      },
    }),
    def<void, never>({
      name: "block.quote", label: "Quote",
      run: (ctx) => ctx.apply("block", toggleQuote),
      state: (s) => ({ active: inQuote(s.doc, s.selection) }),
    }),
    def<void, never>({
      name: "block.rule", label: "Horizontal rule",
      run: (ctx) => ctx.apply("block", insertRule),
    }),
    def<void, never>({
      name: "format.clear", label: "Clear formatting",
      run: (ctx) => {
        if (!isCollapsed(ctx.snapshot.selection)) return ctx.apply("format", (doc, sel) => removeMarks(doc, sel, FORMATTING));
        return ctx.setStoredMarks(caretMarks(ctx.snapshot).filter((m) => !FORMATTING.includes(m.type)));
      },
    }),
    // Types text at the caret, in place of a selection, as if it had been typed (a symbol from a menu, say).
    def<{ readonly text?: string } | string | undefined, never>({
      name: "text.insert", label: "Insert text",
      run: (ctx, arg) => {
        const text = typeof arg === "string" ? arg : typeof arg?.text === "string" ? arg.text : "";
        if (text === "" || /[\u0000-\u0008\u000b-\u001f\u007f]/.test(text)) return false;
        return ctx.apply("insert", (doc, sel) => insertText(doc, sel, text, ctx.snapshot.storedMarks));
      },
    }),
    // Replaces the whole document with this HTML as one undo step (the source view uses it). The HTML is read like anything pasted or loaded.
    def<{ readonly html?: string } | undefined, never>({
      name: "document.setHtml", label: "Set HTML",
      run: (ctx, arg) => (typeof arg?.html === "string" ? ctx.apply("source", () => { const doc = ctx.parseHtml(arg.html as string); return { doc, selection: caret(startOf(doc)) }; }) : false),
    }),
    colorCommand("format.color", "Text color", "color"),
    colorCommand("format.background", "Highlight", "background"),
    def<void, never>({
      name: "block.paragraph", label: "Paragraph",
      run: (ctx) => ctx.apply("block", (doc, sel) => setBlockType(doc, sel, { type: "p" })),
      state: (s) => {
        const kind = blockKindAt(s.doc, s.selection);
        return { enabled: kind?.type === "p" || kind?.type === "h" || kind?.type === "pre", active: kind?.type === "p" };
      },
    }),
    def<Align, Align>({
      name: "block.align", label: "Align",
      run: (ctx, align) => ctx.apply("block", (doc, sel) => setAlign(doc, sel, align)),
      state: (s) => {
        const kind = blockKindAt(s.doc, s.selection);
        return { enabled: kind?.type === "p" || kind?.type === "h", value: alignAt(s.doc, s.selection) ?? "left" };
      },
    }),

    // In a list this is the list's own indent (a plugin's); anywhere else a paragraph or heading moves in or out by a step.
    ...([["block.indent", "Indent", 1], ["block.outdent", "Outdent", -1]] as const).map(([name, label, step]) => def<void, number>({
      name, label,
      run: (ctx) => {
        const kind = blockKindAt(ctx.snapshot.doc, ctx.snapshot.selection)?.type;
        if (kind === "li" || kind === "dt" || kind === "dd") return ctx.run(step > 0 ? "list.indent" : "list.outdent");
        return ctx.apply("block", (doc, sel) => changeIndent(doc, sel, step));
      },
      state: (s) => {
        const kind = blockKindAt(s.doc, s.selection)?.type;
        const level = indentAt(s.doc, s.selection);
        return { enabled: kind === "li" || kind === "dt" || kind === "dd" || ((kind === "p" || kind === "h") && (step > 0 ? level < MAX_INDENT : level > 0)), value: level };
      },
    })),
    def<"ltr" | "rtl" | "" | undefined, string>({
      name: "block.direction", label: "Text direction",
      run: (ctx, dir) => ctx.apply("block", (doc, sel) => setDirection(doc, sel, dir === "ltr" || dir === "rtl" ? dir : undefined)),
      state: (s) => {
        const kind = blockKindAt(s.doc, s.selection);
        return { enabled: kind?.type === "p" || kind?.type === "h", value: directionAt(s.doc, s.selection) ?? "" };
      },
    }),

    def<LinkArg, LinkValue>({
      name: "link.set", label: "Link",
      run: (ctx, arg) => {
        if (!arg?.href) return false;
        // The link is written as HTML and read back the way the editor reads anything, so its content policy (the schemes, the link types) decides.
        const { text, ...given } = arg;
        const asHtml = exportInline([{ type: "text", text: ".", marks: [{ type: "link", ...given, newTab: given.newTab === true }] }]);
        const read = ctx.parseHtml(asHtml).blocks[0];
        const mark = read?.type === "p" ? linkMarkAt({ blocks: [read] }, caret({ path: [0], offset: 1 })) : undefined;
        return !!mark && ctx.apply("link", (doc, sel) => setLink(doc, sel, mark, false, text?.trim()));
      },
      state: (s) => ({ enabled: kindAt(s.doc, s.selection.focus.path) !== "pre", active: linkAt(s.doc, s.selection) !== undefined, value: linkValue(s) }),
    }),
    def<void, never>({
      name: "link.remove", label: "Remove link",
      run: (ctx) => ctx.apply("link", (doc, sel) => setLink(doc, sel, undefined)),
      state: (s) => ({ enabled: linkAt(s.doc, s.selection) !== undefined }),
    }),

  ];
}

export const coreKeys: readonly KeyBinding[] = [
  { key: "Mod-b", command: "format.bold" },
  { key: "Mod-i", command: "format.italic" },
  { key: "Mod-u", command: "format.underline" },
  { key: "Mod-\\", command: "format.clear" },
  { key: "Mod-z", command: "history.undo" },
  { key: "Mod-Shift-z", command: "history.redo" },
  { key: "Ctrl-y", command: "history.redo" },
];

/** The colors offered for text and its background: easy to tell apart, and readable as text on white. */
const PALETTE: readonly (readonly [string, string])[] = [
  ["Red", "#c62828"], ["Orange", "#e65100"], ["Yellow", "#f9a825"], ["Green", "#2e7d32"], ["Blue", "#1565c0"], ["Purple", "#6a1b9a"], ["Gray", "#616161"], ["Black", "#000000"],
];

/** A menu of colors for a command that takes a color value; the last entry takes the color away. */
function colorMenu(id: string, label: string, command: string, icon: string, order: number): readonly [UiSlot, UiItem] {
  return ["toolbar.main", {
    kind: "menu", id, label, icon, group: "color", order,
    items: [
      ...PALETTE.map(([name, value]): UiItem => ({ kind: "toggle", id: `${id}-${name.toLowerCase()}`, command, arg: value, label: name, swatch: value })),
      { kind: "separator", id: `${id}-sep` },
      { kind: "button", id: `${id}-none`, command, arg: "", label: "Automatic" },
    ],
  }];
}

/** Symbols people look for and cannot easily type: [name, character]. */
const SYMBOLS: readonly (readonly [string, string])[] = [
  ["Copyright", "©"], ["Registered", "®"], ["Trademark", "™"], ["Euro", "€"], ["Pound", "£"], ["Yen", "¥"], ["Cent", "¢"], ["Section", "§"], ["Paragraph mark", "¶"],
  ["Em dash", "—"], ["En dash", "–"], ["Ellipsis", "…"], ["Bullet", "•"], ["Degree", "°"], ["Micro", "µ"], ["Multiplication", "×"], ["Division", "÷"],
  ["Plus or minus", "±"], ["Not equal", "≠"], ["Less or equal", "≤"], ["Greater or equal", "≥"], ["Left arrow", "←"], ["Right arrow", "→"], ["Up arrow", "↑"], ["Down arrow", "↓"],
  ["Check mark", "✓"], ["Non-breaking space", "\u00a0"],
];

/** Where the editor's own commands appear in a toolbar. Items name commands; they hold no markup. A function, so a bundle that never makes an engine carries none of it. */
export const coreItems = (): readonly (readonly [UiSlot, UiItem])[] => [
  ["toolbar.main", { kind: "button", id: "undo", command: "history.undo", icon: "undo", group: "history", order: 1 }],
  ["toolbar.main", { kind: "button", id: "redo", command: "history.redo", icon: "redo", group: "history", order: 2 }],
  ["toolbar.main", {
    kind: "select", id: "block", command: "block.heading", label: "Block type", group: "block",
    options: [{ value: 0, label: "Paragraph" }, ...([1, 2, 3, 4, 5, 6] as const).map((level) => ({ value: level, label: `Heading ${level}` }))],
  }],
  ["toolbar.main", { kind: "toggle", id: "quote", command: "block.quote", icon: "quote", group: "block", order: 1 }],
  ["toolbar.main", { kind: "toggle", id: "code-block", command: "block.code", icon: "code-block", group: "block", order: 2 }],
  ["toolbar.main", { kind: "button", id: "rule", command: "block.rule", icon: "rule", group: "block", order: 3 }],
  ["toolbar.main", { kind: "toggle", id: "bold", command: "format.bold", icon: "bold", group: "text", order: 1 }],
  ["toolbar.main", { kind: "toggle", id: "italic", command: "format.italic", icon: "italic", group: "text", order: 2 }],
  ["toolbar.main", { kind: "toggle", id: "underline", command: "format.underline", icon: "underline", group: "text", order: 3 }],
  ["toolbar.main", { kind: "toggle", id: "strike", command: "format.strike", icon: "strikethrough", group: "text", order: 4 }],
  ["toolbar.main", { kind: "toggle", id: "code", command: "format.code", icon: "code", group: "text", order: 5 }],
  ["toolbar.main", { kind: "toggle", id: "superscript", command: "format.superscript", icon: "superscript", group: "text", order: 6 }],
  ["toolbar.main", { kind: "toggle", id: "subscript", command: "format.subscript", icon: "subscript", group: "text", order: 7 }],
  ["toolbar.main", { kind: "button", id: "clear-format", command: "format.clear", icon: "clear-format", group: "text", order: 8 }],
  colorMenu("text-color", "Text color", "format.color", "text-color", 1),
  colorMenu("highlight", "Highlight", "format.background", "highlight", 2),
  ...(["left", "center", "right", "justify"] as const).map((align, i): readonly [UiSlot, UiItem] => ["toolbar.main", {
    kind: "toggle", id: `align-${align}`, command: "block.align", arg: align, icon: `align-${align}`, label: `Align ${align}`, group: "align", order: i,
  }]),
  ...(["ltr", "rtl"] as const).map((dir, i): readonly [UiSlot, UiItem] => ["toolbar.main", {
    kind: "toggle", id: `direction-${dir}`, command: "block.direction", arg: dir, icon: `direction-${dir}`, label: dir === "ltr" ? "Left to right" : "Right to left", group: "direction", order: i,
  }]),
  ["toolbar.main", {
    kind: "menu", id: "symbols", label: "Special characters", icon: "symbols", group: "insert", order: 6,
    items: SYMBOLS.map(([name, char]): UiItem => ({ kind: "button", id: `symbol-${name.toLowerCase().replace(/[^a-z]+/g, "-")}`, command: "text.insert", arg: { text: char }, label: char === "\u00a0" ? name : `${char}  ${name}` })),
  }],
  ["toolbar.main", { kind: "button", id: "outdent", command: "block.outdent", icon: "outdent", group: "direction", order: 2 }],
  ["toolbar.main", { kind: "button", id: "indent", command: "block.indent", icon: "indent", group: "direction", order: 3 }],
  ["toolbar.main", { kind: "dialog", id: "link", command: "link.set", label: "Link", icon: "link", group: "insert", order: 1, fields: [
    { name: "href", type: "url", label: "Address", required: true },
    // Filled from the document by a plugin that lists its anchors (`linking`); without one there is nothing to choose and it is not shown.
    { name: "anchor", type: "choice", label: "Or a place in this document", choicesFrom: "anchor.targets", fills: "href" },
    { name: "text", type: "text", label: "Text" },
    { name: "title", type: "text", label: "Title" },
    { name: "rel", type: "text", label: "Relationship (rel)" },
    { name: "newTab", type: "checkbox", label: "Open in a new tab" },
  ] }],
  ["toolbar.main", { kind: "button", id: "unlink", command: "link.remove", icon: "unlink", group: "insert", order: 2 }],
];
