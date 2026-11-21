// Code blocks as a plugin: the language of a block and a picker for it, Tab and Shift+Tab to indent and outdent lines, and a command that
// copies a block's text. Highlighting is the view's part (`view.ts`). It uses only what any plugin gets from the host.
import type { CodeBlock, Doc } from "../model.ts";
import type { Ops } from "../ops.ts";
import type { EditResult, Path, Selection } from "../path.ts";
import type { Plugin } from "../plugin.ts";
import type { Highlighter } from "./tokenize.ts";

/** The id of the code blocks plugin. */
export const CODE_ID = "rathkit.code";

/** What a language may be called: lower case letters, digits and `+ # . -`, at most 32. The importer reads the same. */
export const CODE_LANG = /^[a-z0-9+#.-]{1,32}$/;

/** A language the picker offers: its name in the model and in `class="language-…"`, and the words the picker shows. */
export interface CodeLanguage {
  readonly value: string;
  readonly label: string;
}

/** The languages offered when the host gives none: the ones the built-in highlighter knows. */
export const DEFAULT_LANGUAGES: readonly CodeLanguage[] = [
  { value: "js", label: "JavaScript" }, { value: "ts", label: "TypeScript" }, { value: "html", label: "HTML" }, { value: "css", label: "CSS" },
  { value: "json", label: "JSON" }, { value: "python", label: "Python" }, { value: "sh", label: "Shell" },
];

/** How the code blocks plugin behaves. Every option has a default. */
export interface CodeOptions {
  /** The languages the picker offers, in order. "Plain text" (no language) always comes first. Default `DEFAULT_LANGUAGES`. */
  readonly languages?: readonly CodeLanguage[];
  /** Tab and Shift+Tab indent and outdent the lines of a code block. Off: the browser keeps Tab for moving focus. Default on. */
  readonly tab?: boolean;
  /** What one step of indent is: a tab character or one to eight spaces. Default two spaces. */
  readonly indent?: string;
  /**
   * Colors code blocks that have a language, on the page only: the document and the HTML it saves never change. Pass `tokenize` for the
   * built-in highlighter or a function of your own. Default none.
   */
  readonly highlight?: Highlighter;
  /** Adds a "Copy code" button to the selection toolbar and the context menu. Default off. */
  readonly copy?: boolean;
}

/** The code block a position is in, with its path, if it is in one. */
const codeAt = (ops: Ops, doc: Doc, path: Path): CodeBlock | undefined => {
  const block = ops.kindAt(doc, path) === "pre" ? ops.getBlock(doc, path) : undefined;
  return block?.type === "pre" ? block : undefined;
};

/**
 * Indents (`out` false) or outdents the lines a selection inside one code block touches. A caret with nothing selected gets one step of
 * indent where it is. Undefined when the selection is not inside a single code block.
 */
export function indentCode(ops: Ops, doc: Doc, sel: Selection, unit: string, out: boolean): EditResult | undefined {
  const { anchor, focus } = sel;
  const block = codeAt(ops, doc, focus.path);
  if (!block || ops.pathKey(anchor.path) !== ops.pathKey(focus.path)) return undefined;
  if (!out && anchor.offset === focus.offset) return ops.insertText(doc, sel, unit);
  const text = block.text;
  const from = Math.min(anchor.offset, focus.offset);
  const to = Math.max(anchor.offset, focus.offset);
  // Each line from the one the selection starts on to the one it ends on; a selection that ends at the start of a line leaves that line.
  const edits: { at: number; remove: number }[] = [];
  const spaces = new RegExp(`^(\\t| {1,${unit === "\t" ? 4 : unit.length}})`);
  for (let at = text.lastIndexOf("\n", from - 1) + 1; at <= to; at = text.indexOf("\n", at) + 1) {
    if (at === to && to > from) break;
    edits.push({ at, remove: out ? (spaces.exec(text.slice(at))?.[0].length ?? 0) : 0 });
    if (text.indexOf("\n", at) === -1) break;
  }
  let next = "";
  let last = 0;
  for (const e of edits) { next += text.slice(last, e.at) + (out ? "" : unit); last = e.at + e.remove; }
  next += text.slice(last);
  if (next === text) return undefined;
  const map = (o: number): number => {
    let d = 0;
    for (const e of edits) if (e.at <= o) d += out ? -Math.min(e.remove, o - e.at) : unit.length;
    return o + d;
  };
  const path = focus.path;
  return {
    doc: ops.setContent(doc, path, next === "" ? [] : [{ type: "text", text: next, marks: [] }]),
    selection: { anchor: { path, offset: map(anchor.offset) }, focus: { path, offset: map(focus.offset) } },
  };
}

/** Sets the language of every code block the selection touches; `""` takes it away. */
export function setCodeLanguage(ops: Ops, doc: Doc, sel: Selection, lang: string): EditResult {
  let next = doc;
  for (const path of ops.selectedContainers(doc, sel)) {
    if (!codeAt(ops, next, path)) continue;
    next = ops.mapBlockList(next, path, (blocks, i) => blocks.map((b, k) => {
      if (k !== i || b.type !== "pre") return b;
      const { lang: _, ...rest } = b;
      return lang === "" ? rest : { ...rest, lang };
    }));
  }
  return { doc: next, selection: sel };
}

/** The plugin's engine part, without the page: `codeBlocks` from `@rathkit/rte-core/code` adds highlighting. */
export function codeEngine(options: CodeOptions = {}): Plugin {
  const languages = options.languages ?? DEFAULT_LANGUAGES;
  const unit = options.indent !== undefined && /^(\t| {1,8})$/.test(options.indent) ? options.indent : "  ";
  return {
    id: CODE_ID,
    api: "1",
    setup(host) {
      const { ops } = host;
      const allowed = new Set(languages.map((l) => l.value));
      host.command<string, string>({
        name: "code.language", label: "Language",
        run: (ctx, arg) => {
          const lang = typeof arg === "string" ? arg.trim().toLowerCase() : "";
          if (lang !== "" && (!CODE_LANG.test(lang) || !allowed.has(lang))) return false;
          return ctx.apply("code.language", (doc, sel) => setCodeLanguage(ops, doc, sel, lang));
        },
        // On where any code block is selected; the value is the first one's language.
        state: (s) => {
          let block = codeAt(ops, s.doc, s.selection.focus.path);
          if (!block && !ops.isCollapsed(s.selection)) for (const path of ops.selectedContainers(s.doc, s.selection)) if ((block = codeAt(ops, s.doc, path))) break;
          return { enabled: block !== undefined, value: block?.lang ?? "" };
        },
      });
      const inCode = (s: { doc: Doc; selection: Selection }): boolean => codeAt(ops, s.doc, s.selection.focus.path) !== undefined;
      for (const out of [false, true]) {
        host.command({
          name: out ? "code.outdent" : "code.indent", label: out ? "Outdent code" : "Indent code",
          // In a code block the key is taken even when there is nothing to change, so it never moves an item of a list round the block.
          // Escape and then Tab still moves the focus on (the engine sees to that).
          run: (ctx) => {
            if (!inCode(ctx.snapshot)) return false;
            ctx.apply("code.indent", (doc, sel) => indentCode(ops, doc, sel, unit, out) ?? { doc, selection: sel });
            return true;
          },
          state: (s) => ({ enabled: inCode(s) }),
        });
      }
      host.command({
        name: "code.copy", label: "Copy code", mutates: false,
        run: (ctx) => {
          const block = codeAt(ops, ctx.snapshot.doc, ctx.snapshot.selection.focus.path);
          const clipboard = (globalThis as { navigator?: { clipboard?: { writeText(text: string): Promise<void> } } }).navigator?.clipboard;
          if (!block || !clipboard) return false;
          clipboard.writeText(block.text).catch(() => undefined);
          return true;
        },
        state: (s) => ({ enabled: inCode(s) }),
      });
      host.ui("toolbar.main", {
        kind: "select", id: "code-language", command: "code.language", label: "Language", group: "block", order: 3,
        options: [{ value: "", label: "Plain text" }, ...languages],
      });
      if (options.copy) {
        host.ui("toolbar.floating", { kind: "button", id: "code-copy", command: "code.copy", label: "Copy code", group: "code" });
        host.ui("menu.context", { kind: "button", id: "code-copy", command: "code.copy", label: "Copy code", group: "code" });
      }
      if (options.tab ?? true) {
        host.keybinding({ key: "Tab", command: "code.indent", stack: true });
        host.keybinding({ key: "Shift-Tab", command: "code.outdent", stack: true });
      }
    },
  };
}
