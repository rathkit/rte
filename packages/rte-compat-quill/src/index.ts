// A page that uses Quill 2 can move to this editor in steps: `compat.mount(host, quillOptions)` builds our editor from the settings the page already
// has, and the instance answers Quill's methods and events over it. Each setting, method and event the Quill 2.0.3 documentation lists has a row
// below saying what it comes to here. What needs Quill's own document model (positions counted in characters, blots, registries) is refused, and the
// note on each row says what to use instead.
import { defineCompat, htmlFromText, layoutFrom, type EventEntry, type Instance, type MethodEntry, type OptionEntry, type Surface } from "@rathkit/rte-compat-core";
import { deltaFromHtml, htmlFromDelta, type DeltaLike } from "./delta.ts";

export { deltaFromHtml, htmlFromDelta, type DeltaLike, type Op } from "./delta.ts";


// The table is built inside one function, so a page that imports the package without using `compat` carries none of it.
function build() {
  /** Quill's toolbar buttons, as keys, and the items of ours they are. A button with no item of ours maps to `null`. */
  const BUTTONS: Record<string, string | readonly string[] | null> = {
    bold: "bold", italic: "italic", underline: "underline", strike: "strike", blockquote: "quote", "code-block": "code-block", code: "code", link: "link",
    image: "image", video: null, formula: null, clean: "clear-format", header: "block", "list:ordered": "list-numbered", "list:bullet": "list-bulleted",
    "list:check": "list-check", "indent:+1": "indent", "indent:-1": "outdent", "script:sub": "subscript", "script:super": "superscript",
    size: null, font: null, color: null, background: null, align: null, direction: null,
  };

  /** The key a toolbar entry goes by: a string as it is, `{ list: "ordered" }` as `list:ordered`, `{ header: [1, 2, false] }` as `header`. */
  const keyOf = (entry: unknown): string[] => {
    if (typeof entry === "string") return [entry];
    if (entry !== null && typeof entry === "object") return Object.entries(entry).map(([k, v]) => (Array.isArray(v) || typeof v === "boolean" ? k : `${k}:${v}`));
    return [];
  };

  /** The groups a toolbar list makes: a nested list is a group of its own, and the controls between nested lists are one group. */
  function groupsOf(items: readonly unknown[]): string[][] {
    const out: string[][] = [];
    let run: string[] = [];
    for (const entry of items) {
      if (Array.isArray(entry)) {
        if (run.length) out.push(run);
        run = [];
        out.push(entry.flatMap(keyOf));
      } else run.push(...keyOf(entry));
    }
    if (run.length) out.push(run);
    return out;
  }

  const FORMATS: Record<string, string[]> = {
    bold: ["bold"], italic: ["italic"], underline: ["underline"], strike: ["strike"], blockquote: ["quote"], "code-block": ["code-block"], code: ["code"], link: ["link"],
    image: ["image"], header: ["block"], list: ["list-bulleted", "list-numbered", "list-check"], indent: ["indent", "outdent"], script: ["subscript", "superscript"],
  };

  const onOff = (plan: { layout?: string | false }, layout: string): void => { plan.layout = layout; };

  const options: OptionEntry[] = [
    ["bounds", "ignored", "Dialogs and menus are placed by the interface itself, so there is no container to confine them to."],
    ["debug", "ignored", "Logging levels have no counterpart; problems are reported as warnings or thrown."],
    ["formats", "approximated", "Narrows the toolbar to the buttons for those formats. It does not stop other formats from being pasted or typed; use the content profile for that.", (value, plan) => {
      if (!Array.isArray(value) || plan.layout !== undefined) return;
      onOff(plan, [...new Set(value.flatMap((f: string) => FORMATS[f] ?? []))].join(" "));
    }],
    ["placeholder", "mapped", "The hint shown while the editor is empty.", (value, plan) => { plan.placeholder = String(value); }],
    ["readOnly", "mapped", "No edits; the editor can still be focused, selected in and copied from.", (value, plan) => { plan.readOnly = Boolean(value); }],
    ["registry", "refused", "A registry of formats is Quill's own model. Add a plugin to the editor with the `options` property instead."],
    ["theme", "approximated", "`snow` is the toolbar above the writing area; `bubble` is the selection toolbar with none above; no theme means no toolbar. The look is ours (see the themes package).", (value, plan) => {
      if (value === "bubble") { plan.layout = false; plan.ui["selection-toolbar"] = ""; }
      else if (!value) plan.layout = false;
    }],
    ["modules", "ignored", "A container: each module's own settings have rows below.", () => undefined],
    ["modules.toolbar", "approximated", "A list of controls (strings, or objects such as `{ list: \"ordered\" }`) becomes our toolbar layout; `true` is our default toolbar; `false` or `null` is none. A selector for a toolbar of your own markup is not supported.", (value, plan) => {
      if (value === false || value === null) { plan.layout = false; return; }
      if (value === true || typeof value === "string") return;
      if (Array.isArray(value)) plan.layout = layoutFrom(groupsOf(value), BUTTONS).layout;
    }],
    ["modules.toolbar.container", "approximated", "A list of controls works as for `modules.toolbar`; a selector or element for your own toolbar markup is not supported (our toolbar is built for you).", (value, plan) => {
      if (Array.isArray(value)) plan.layout = layoutFrom(groupsOf(value), BUTTONS).layout;
    }],
    ["modules.toolbar.handlers", "refused", "Handlers receive Quill's instance. Run our commands from your own buttons (`instance.surface.run(\"format.bold\")`) or add an item with `editor.ui.add`."],
    ["modules.keyboard.bindings", "refused", "Bindings run handlers with Quill's range and context objects. Add keys to the editor's key map with a plugin."],
    ...["key", "handler", "shortKey", "metaKey", "ctrlKey", "shiftKey", "altKey", "collapsed", "empty", "format", "offset", "prefix", "suffix"].map((k): OptionEntry => [`modules.keyboard.bindings.<name>.${k}`, "refused", "Part of a key binding, which is refused as a whole."]),
    ["modules.history.delay", "ignored", "Typing and deleting in a row are one undo step; the window is not set by a number."],
    ["modules.history.maxStack", "ignored", "The history has its own depth."],
    ["modules.history.userOnly", "ignored", "Changes made through the instance's methods are not edits in the history either way, except the ones that replace the document, which start a new history."],
    ["modules.clipboard.matchers", "refused", "Matchers get Quill's nodes and deltas. What is kept on paste is set by the content profile."],
    ["modules.syntax", "ignored", "Code blocks are kept, with their language; highlighting is not done by the editor."],
    ["modules.syntax.hljs", "ignored", "No highlighter is used."],
  ];

  /** Runs `command` so the state ends up as `want`. */
  const toggle = (s: Surface, command: string, want: boolean): void => { if (Boolean(s.state(command)?.active) !== want) s.run(command); };

  /** Quill's `format(name, value)` over the selection, through our commands. */
  function format(s: Surface, name: string, value: unknown): void {
    switch (name) {
      case "bold": toggle(s, "format.bold", Boolean(value)); return;
      case "italic": toggle(s, "format.italic", Boolean(value)); return;
      case "underline": toggle(s, "format.underline", Boolean(value)); return;
      case "strike": toggle(s, "format.strike", Boolean(value)); return;
      case "code": toggle(s, "format.code", Boolean(value)); return;
      case "script":
        toggle(s, "format.subscript", value === "sub");
        toggle(s, "format.superscript", value === "super");
        return;
      case "header": s.run("block.heading", typeof value === "number" ? value : 0); return;
      case "blockquote": toggle(s, "block.quote", Boolean(value)); return;
      case "code-block": toggle(s, "block.code", Boolean(value)); return;
      case "list":
        if (value === "ordered") s.run("list.numbered");
        else if (value === "bullet") s.run("list.bulleted");
        else if (value === "check") s.run("list.checklist");
        else s.run("list.paragraph");
        return;
      case "indent": s.run(value === "-1" || (typeof value === "number" && value < 0) ? "block.outdent" : "block.indent"); return;
      case "align": s.run("block.align", value ? String(value) : "left"); return;
      case "direction": s.run("block.direction", value === "rtl" ? "rtl" : ""); return;
      case "color": s.run("format.color", value ? String(value) : ""); return;
      case "background": s.run("format.background", value ? String(value) : ""); return;
      case "link":
        if (value) s.run("link.set", { href: String(value) });
        else s.run("link.remove");
        return;
      default: throw new Error(`format "${name}" has no counterpart in this editor`);
    }
  }

  const noRange = (what: string): never => { throw new Error(`${what}: positions counted in characters are not available; use the selection and our commands (instance.surface.run), or replace the document`); };

  const wholeOnly = (name: string, args: unknown[]): void => { if (args.some((a) => a !== undefined)) noRange(name); };

  const methods: MethodEntry[] = [
    ["deleteText", "refused", "Takes a position counted in characters. Select the text and run `history`-aware commands, or replace the document."],
    ["getContents", "approximated", "The whole document as a delta, for the formats both have (colors, fonts, sizes and tables are not in it). A range is refused.", (s, ...a) => { wholeOnly("getContents", a); return deltaFromHtml(s.html()); }],
    ["getLength", "approximated", "The length of the text, counting a line break after each block as Quill does.", (s) => s.text().length],
    ["getText", "approximated", "The document's text with a line break after each block; a range is counted in characters of that text.", (s, index?: number, length?: number) => {
      const text = s.text();
      return index === undefined ? text : text.slice(index, length === undefined ? undefined : index + length);
    }],
    ["getSemanticHTML", "approximated", "The document as HTML. A range is refused.", (s, ...a) => { wholeOnly("getSemanticHTML", a); return s.html(); }],
    ["insertEmbed", "refused", "Takes a position counted in characters. Run `image.insert` with `{ src, alt }` at the caret."],
    ["insertText", "refused", "Takes a position counted in characters. Run `text.insert` with `{ text }` at the caret."],
    ["setContents", "approximated", "Replaces the document from a delta, for the formats both have; the history starts again.", (s, delta: DeltaLike) => { s.setHtml(htmlFromDelta(delta)); return delta; }],
    ["setText", "approximated", "Replaces the document with the text, one paragraph for each line.", (s, text: string) => { s.setHtml(htmlFromText(String(text))); }],
    ["updateContents", "refused", "Applies a change delta by position. Replace the document with `setContents`."],
    ["format", "approximated", "Formats the selection through our commands, for bold, italic, underline, strike, code, script, header, blockquote, code-block, list, indent, align, direction, color, background and link. Other names throw.", (s, name: string, value: unknown) => { format(s, name, value); }],
    ["formatLine", "refused", "Takes a range counted in characters. Select the lines and use `format`."],
    ["formatText", "refused", "Takes a range counted in characters. Select the text and use `format`."],
    ["getFormat", "approximated", "The formats active at the caret, from our command states (bold, italic, underline, strike, code, script). A range is refused.", (s, ...a) => {
      wholeOnly("getFormat", a);
      const out: Record<string, unknown> = {};
      for (const [name, command] of [["bold", "format.bold"], ["italic", "format.italic"], ["underline", "format.underline"], ["strike", "format.strike"], ["code", "format.code"]] as const) if (s.state(command)?.active) out[name] = true;
      if (s.state("format.subscript")?.active) out.script = "sub";
      if (s.state("format.superscript")?.active) out.script = "super";
      return out;
    }],
    ["removeFormat", "refused", "Takes a range counted in characters. Select the text and run `format.clear`."],
    ["getBounds", "refused", "Takes a position counted in characters."],
    ["getSelection", "refused", "A selection counted in characters is not available. Listen for `selection` on the element, or read `editor.selection`."],
    ["setSelection", "approximated", "Only `setSelection(null)` (take the focus out) is supported; a position counted in characters is refused.", (s, index: unknown) => { if (index === null) s.blur(); else noRange("setSelection"); }],
    ["scrollSelectionIntoView", "ignored", "The browser keeps the caret in view while typing.", () => undefined],
    ["blur", "mapped", "Takes the focus out of the editor.", (s) => { s.blur(); }],
    ["focus", "mapped", "Focuses the editor.", (s) => { s.focus(); }],
    ["disable", "mapped", "Makes the editor read-only.", (s) => { s.setReadOnly(true); }],
    ["enable", "mapped", "Makes the editor editable again (or read-only, for `false`).", (s, enabled = true) => { s.setReadOnly(!enabled); }],
    ["hasFocus", "approximated", "Whether focus is inside the editor element.", (s) => Boolean((s.element as unknown as { matches?: (q: string) => boolean }).matches?.(":focus-within"))],
    ["update", "ignored", "Changes are picked up as they happen.", () => undefined],
    ["scrollRectIntoView", "ignored", "Scroll the page yourself; there is no editor-level scrolling.", () => undefined],
    ["on", "mapped", "Registers a listener for `text-change`, `selection-change` or `editor-change`."],
    ["once", "mapped", "As `on`, removed after its first call."],
    ["off", "mapped", "Removes a listener."],
    ["getIndex", "refused", "Blots are Quill's own model."],
    ["getLeaf", "refused", "Blots are Quill's own model."],
    ["getLine", "refused", "Blots are Quill's own model."],
    ["getLines", "refused", "Blots are Quill's own model."],
    ["find", "refused", "Finds a Quill or blot for a node; there is neither."],
    ["addContainer", "refused", "Adds an element beside the editor in Quill's markup; add yours beside the host."],
    ["getModule", "approximated", "Gives `history`, `toolbar`, `keyboard` or `clipboard` as an object with the methods listed below (and `undefined` for any other name).", function (this: Instance, _s, name: string) {
      const module = ["history", "toolbar", "keyboard", "clipboard"].includes(name) ? this[name] : undefined;
      return module;
    }],
    ["debug", "ignored", "No logging levels.", () => undefined],
    ["import", "refused", "Quill's registry has no counterpart."],
    ["register", "refused", "Quill's registry has no counterpart. Add a plugin through the element's `options`."],
    ["keyboard.addBinding", "refused", "Handlers get Quill's range and context. Use a plugin's key map."],
    ["toolbar.addHandler", "refused", "Handlers get Quill's instance. Run commands from your own button, or add an item with `editor.ui.add`."],
    ["history.undo", "mapped", "Undoes the last step.", (s) => { s.run("history.undo"); }],
    ["history.redo", "mapped", "Redoes the last undone step.", (s) => { s.run("history.redo"); }],
    ["history.clear", "approximated", "Starts the history again with the document as it is.", (s) => { s.setHtml(s.html()); }],
    ["history.cutoff", "ignored", "Steps are cut where the editor cuts them.", () => undefined],
    ["clipboard.addMatcher", "refused", "Matchers get Quill's nodes and deltas. Set what is kept with the content profile."],
    ["clipboard.dangerouslyPasteHTML", "approximated", "Replaces the document with the HTML, read as anything pasted is (what is not allowed is dropped). The form with a position is refused.", (s, ...a: unknown[]) => {
      const html = a.find((x) => typeof x === "string");
      if (typeof a[0] === "number") noRange("clipboard.dangerouslyPasteHTML");
      s.setHtml(String(html ?? ""));
    }],
  ];

  /** The document as of the last change each instance reported, to give the second argument of `text-change`. */
  const previous = new WeakMap<Surface, string>();

  /** The delta of the new document and of the one before it; remembers the new one. */
  function changed(s: Surface, html: string): [DeltaLike, DeltaLike] {
    const before = previous.get(s) ?? s.plan.html;
    previous.set(s, html);
    return [deltaFromHtml(html), deltaFromHtml(before)];
  }

  const events: EventEntry[] = [
    ["text-change", "approximated", "Sent after each edit. The first argument is the whole new document as a delta (Quill sends the change), the second the document before it, and the source is `user`. Changes made through the instance's methods are not sent.", "change", (detail, s) => [...changed(s, detail.html), "user"]],
    ["selection-change", "approximated", "Sent when the editor gains focus (a collapsed range at 0, since positions are not counted in characters here) and when it loses it (`null`); the source is `user`.", ["focus", "blur"], (_d, _s, ours) => (ours === "blur" ? [null, { index: 0, length: 0 }, "user"] : [{ index: 0, length: 0 }, null, "user"])],
    ["editor-change", "approximated", "Sent for each `text-change` and `selection-change` above, with the name first.", ["change", "focus", "blur"], (detail, s, ours) => {
      if (ours === "change") return ["text-change", ...changed(s, detail.html), "user"];
      return ["selection-change", ours === "blur" ? null : { index: 0, length: 0 }, ours === "blur" ? { index: 0, length: 0 } : null, "user"];
    }],
  ];

  return defineCompat({ product: "Quill", version: "2.0.3", source: "the configuration, API and module pages of the Quill 2.0.3 documentation", options, methods, events, dotted: true });
}

/** Quill 2.0.3, as a compatibility package: `compat.mount(host, quillOptions)`. */
export const compat = /* @__PURE__ */ build();
