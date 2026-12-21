// The editing surface. The document model is the source of truth: the view intercepts the browser's
// input events, applies each one to the model, then draws the model back. The browser never edits the
// document itself, so Chromium, Firefox and WebKit all end up with the same result.
import { createEngine } from "../core.ts";
import {
  caret, clampPos, deleteBackward, deleteForward, deleteSelection, deleteToEdge, deleteWord, extractSelection, insertBlocks, insertLineBreak,
  endAtBlockEnd, endOf, insertText, isCollapsed, moveSelection, selectedText, splitBlock, startOf, transposeChars, type EditResult,
} from "../edit.ts";
import type { Engine } from "../engine.ts";
import type { Plugin, ViewChange, ViewHost } from "../plugin.ts";
import { exportHtml } from "../export.ts";
import { ops } from "../ops.ts";
import type { ContentOptions } from "../policy.ts";
import type { Warning } from "../warning.ts";
import { importBlocks, importHtml } from "../import.ts";
import { inlineLength, type Block, type Doc, type MarkType } from "../model.ts";
import { pasteBlocks, type ClipboardData, type PasteHandler } from "../paste.ts";
import { cellChain, containerPaths, getBlock, getContent, pathKey, sameCells, setContent, type Pos, type Selection } from "../path.ts";
import { imageSelection } from "../imageselect.ts";
import { missingFeatures } from "./support.ts";
import { createHighlights } from "./highlight.ts";
import { blockOf, containerAt, createRenderCache, domFromPos, isGroup, posFromDom, renderDoc } from "./render.ts";

/** The most top-level blocks the editor is held to: a document of this many paragraphs loads and scrolls within the budgets. Past it `large-document` is reported. */
const SUPPORTED_BLOCKS = 50000;

/** Input types the browser may ask for that are commands here: the command, and what it is given ("data" is the event's text). */
const INPUT_COMMANDS: Readonly<Record<string, readonly [string, unknown?]>> = {
  formatSubscript: ["format.subscript"], formatSuperscript: ["format.superscript"],
  formatJustifyLeft: ["block.align", "left"], formatJustifyCenter: ["block.align", "center"], formatJustifyRight: ["block.align", "right"], formatJustifyFull: ["block.align", "justify"],
  insertHorizontalRule: ["block.rule"], formatRemove: ["format.clear"],
  formatFontColor: ["format.color", "data"], formatBackColor: ["format.background", "data"],
  formatIndent: ["block.indent"], formatOutdent: ["block.outdent"],
  insertLink: ["link.set", "href"], insertOrderedList: ["list.numbered"], insertUnorderedList: ["list.bulleted"],
  formatSetBlockTextDirection: ["block.direction", "data"],
};

/**
 * What the browser editor takes: the element to draw in, the starting HTML, whether it is read-only or disabled, the plugins, the
 * content policy, a placeholder, a length limit and the callbacks.
 */
export interface EditorOptions {
  /** The element the editor is drawn in. */
  readonly element: HTMLElement;
  /** The starting document as HTML. It is read like anything pasted or loaded, under the content policy. */
  readonly html?: string;
  /** Functions that see a paste before the editor reads it: the first to return blocks takes the paste. */
  readonly pasteHandlers?: readonly PasteHandler[];
  /** No edits; the page can still be focused, selected and copied from. Default false. */
  readonly readOnly?: boolean;
  /** Read-only, and also out of the tab order and not focusable: for a field that does not apply now. Default false. */
  readonly disabled?: boolean;
  /** Draw remote (`http`, `https`) images. Off by default, so pasting never makes the browser fetch anything. */
  readonly loadRemoteImages?: boolean;
  /** Called with the `inputType` of input the editor does not handle. That input is blocked, not applied. */
  readonly onUnhandledInput?: (inputType: string) => void;
  /** Plugins to add: lists, for one (`@rathkit/rte-core/lists`). With none, the editor has only what is built in. */
  readonly plugins?: readonly Plugin[];
  /**
   * A hint shown while the document is empty. The editor marks itself `data-rte-empty` when empty, says the hint to assistive
   * technology (`aria-placeholder`) and puts it in the custom property `--rte-placeholder`; the styled interface draws it.
   */
  readonly placeholder?: string;
  /** The most text the document may hold, in characters. Typing and pasting past it are refused (see `onMaxLength`). */
  readonly maxLength?: number;
  /** Told about problems the editor carried on from (a plugin that threw, content that was refused): see docs/ERRORS.md. Default: the console. */
  readonly onWarning?: (warning: Warning) => void;
  /** What is kept and dropped when HTML is read: a profile and single choices on top of it. See docs/CONTENT-POLICY.md. */
  readonly content?: ContentOptions;
  /** Called when an edit is refused for being past `maxLength`, with the limit and what the length would have been. */
  readonly onMaxLength?: (info: { readonly limit: number; readonly wouldBe: number }) => void;
  /** Whether the browser checks spelling here. Default: the browser's own setting for the page. */
  readonly spellcheck?: boolean;
  /** Put the caret in the editor when it is made. */
  readonly autofocus?: boolean;
  /**
   * The words the writing area says to assistive technology, by the ids in `CONTENT_MESSAGES` (`content.notes`, `content.done`,
   * `content.footnote`); the others are said in English. Other keys are not read, so a message pack's `messages` can be given as it is.
   * Read when the editor is made.
   */
  readonly messages?: Readonly<Record<string, unknown>>;
}

type Listener = (editor: Editor) => void;

/**
 * What an editor reports, by name (`editor.on(name, listener)`). Every package that wraps the editor reports the same five things
 * with the same timing; see docs/EVENTS.md.
 * - `change`: the document's HTML, after an edit that altered it. Not for `setHtml`, and not for a selection that moved.
 * - `focus` and `blur`: the editor's own focus moved in or out.
 * - `selection`: the selection moved or changed.
 */
export interface EditorEvents {
  /** Called with the document's HTML after an edit that altered it. Not for `setHtml`, and not for a selection that only moved. */
  change: (html: string) => void;
  /** Called when the editor's own surface gains the keyboard focus. */
  focus: (editor: Editor) => void;
  /** Called when the editor's own surface loses the keyboard focus. Focus moving to the toolbar counts. */
  blur: (editor: Editor) => void;
  /** Called when the caret or selection moved or changed; typing moves it too. */
  selection: (selection: Selection) => void;
}

/**
 * The editor on a page: it draws a document in an element, handles the keyboard, mouse, clipboard and composition, and reports
 * what changes. The state, commands and plugins are in `engine`, which has no page of its own.
 */
export class Editor {
  readonly element: HTMLElement;
  /** The editor's state, commands, keys and plugins. It has no DOM, so everything it does can be driven without a page. */
  readonly engine: Engine;
  private composing = false;
  /** When the last deleting input event came (see `onBeforeInput`). */
  private deletedAt: number | undefined;
  private reading = false;
  private userReadOnly = false;
  private isDisabled = false;
  private ownTabindex = false;
  private savedTabindex: string | null = null;
  private readonly loadRemoteImages: boolean;
  private readonly messages: Readonly<Record<string, unknown>> | undefined;
  private readonly unhandled: ((inputType: string) => void) | undefined;
  private dragSource: Selection | null = null;
  /** A drag from here was dropped where nothing took it, so a move asked for afterwards must not delete the source. */
  private droppedNowhere = false;
  private readonly renderCache = createRenderCache();
  /** Notices changes to the page that the editor did not make, so the block they touched is drawn again from the model. */
  private readonly observer: MutationObserver;
  private readonly cleanups: (() => void)[] = [];
  private readonly changeListeners = new Set<(change: ViewChange) => void>();
  /** Set while `setHtml` replaces the document, so replacing it is not reported as an edit. */
  private replacing = false;
  /** Lets each `change` listener forget what it last reported, after the document was replaced. */
  private readonly resyncs = new Set<() => void>();
  private readonly viewHost: ViewHost;
  private readonly highlights = createHighlights((from, to) => this.rangeFor(from, to));

  constructor(options: EditorOptions) {
    this.element = options.element;
    this.loadRemoteImages = options.loadRemoteImages ?? false;
    this.messages = options.messages;
    this.unhandled = options.onUnhandledInput;
    this.engine = createEngine({
      readOnly: (options.readOnly ?? false) || (options.disabled ?? false),
      // Before the engine reads the selection, bring it up to date from the page; asked to focus, focus the page.
      beforeAccess: () => { if (!this.shown) this.readSelection(); },
      focus: () => this.element.focus(),
      ...(options.content ? { content: options.content } : {}),
      ...(options.onWarning ? { onWarning: options.onWarning } : {}),
      ...(options.maxLength !== undefined ? { maxLength: options.maxLength } : {}),
      ...(options.onMaxLength ? { onMaxLength: options.onMaxLength } : {}),
    });
    // A browser below the support window is told about before anything that needs the missing features is touched (docs/SUPPORT.md).
    const missing = missingFeatures();
    if (missing.length > 0) this.engine.report({ code: "unsupported-browser", message: `This browser lacks what the editor needs: ${missing.join(", ")}. The editor starts, but nothing is promised about how it behaves; see the support window in docs/SUPPORT.md.` });
    this.observer = new MutationObserver((records) => {
      for (const record of records) {
        let node: Node | null = record.target;
        // Something changed the root's own children, or a group's: what was drawn there can no longer be taken as it was left.
        if ((node === this.element || isGroup(node)) && record.type === "childList") this.renderCache.stale = true;
        // Inside a table the cells around the change are marked too, so only they are drawn again, not the whole table.
        for (let up: Node | null = node; up && up !== this.element; up = up.parentNode) {
          if (up instanceof HTMLElement && (up.tagName === "TD" || up.tagName === "TH")) this.renderCache.dirty.add(up);
        }
        node = node && blockOf(this.element, node);
        if (node) this.renderCache.dirty.add(node);
      }
    });
    this.viewHost = {
      element: this.element, engine: this.engine, ops,
      listen: (target, type, handler) => this.listen(target as EventTarget, type, handler as (e: Event) => void),
      quiet: () => { this.observer.takeRecords(); },
      holdSelection: () => { this.held = this.engine.selection; this.writeSelection(); },
      highlight: (name, spans, priority) => this.highlights.set(name, spans, priority),
      onChange: (listener) => { this.changeListeners.add(listener); return () => this.changeListeners.delete(listener); },
      posFromDom: (node, offset) => posFromDom(this.element, node as Node, offset),
      domFromPos: (pos) => domFromPos(this.element, pos),
    };
    this.engine.pasteHandlers.push(...(options.pasteHandlers ?? []));
    // A plugin that cannot be added (a clash of ids, an API it does not support) is reported and left out; the others still start.
    for (const plugin of options.plugins ?? []) {
      try { this.use(plugin); } catch (error) { this.engine.report({ code: "plugin-rejected", plugin: plugin.id, message: `${plugin.id} was not added: ${error instanceof Error ? error.message : String(error)}`, error }); }
    }
    // The document is read once the plugins are in, so what they teach the importer applies to it.
    this.engine.setDocument(importHtml(options.html ?? "", this.engine.importOptions));
    this.userReadOnly = options.readOnly ?? false;
    this.isDisabled = options.disabled ?? false;
    this.applyAccess();
    this.element.setAttribute("role", "textbox");
    this.element.setAttribute("aria-multiline", "true");
    this.element.style.whiteSpace = "pre-wrap";
    if (options.spellcheck !== undefined) this.element.spellcheck = options.spellcheck;
    this.setPlaceholder(options.placeholder ?? "");
    this.draw();
    // The page follows the model: after every change to the document it is drawn again, and a selection the editor set (not one
    // the page reported) is written to the page.
    let wasFocused = this.engine.snapshot.focused;
    this.cleanups.push(this.engine.onTransaction((snapshot, _previous, change) => {
      if (this.shown && (change.docChanged || change.selectionChanged)) this.dropShown();
      if (change.docChanged) this.draw();
      else if (change.selectionChanged && !this.reading) this.writeSelection();
      const focusMoved = snapshot.focused !== wasFocused;
      wasFocused = snapshot.focused;
      if (change.docChanged || change.selectionChanged || focusMoved) for (const listener of [...this.changeListeners]) listener({ ...change, focusMoved });
    }));
    this.listen(this.element, "focusin", () => this.engine.setFocused(true));
    this.listen(this.element, "focusout", () => this.engine.setFocused(false));
    this.listen(this.element, "beforeinput", (e) => this.onBeforeInput(e as InputEvent));
    this.listen(this.element, "paste", (e) => this.onPaste(e as ClipboardEvent));
    // A click on a task's checkbox ticks it without moving the caret. (The checkbox is not text; the command is the lists plugin's.)
    this.listen(this.element, "mousedown", (e) => {
      const box = (e.target as Element | null)?.closest?.("[data-rte-check]");
      if (!box || !this.element.contains(box)) return;
      e.preventDefault();
      const item = box.closest("li");
      const path = item && posFromDom(this.element, item, 0)?.path;
      if (path) this.engine.commands.run("list.toggleChecked", { path });
    });
    this.listen(this.element, "keydown", (e) => this.onKeyDown(e as KeyboardEvent));
    this.listen(this.element, "copy", (e) => this.onCopy(e as ClipboardEvent, false));
    this.listen(this.element, "cut", (e) => this.onCopy(e as ClipboardEvent, true));
    this.listen(this.element, "dragstart", (e) => this.onDragStart(e as DragEvent));
    this.listen(this.element, "dragend", () => { this.dragSource = null; this.droppedNowhere = false; });
    // A drag from here that is dropped somewhere else on the page. Firefox asks the source to delete the dragged selection (`deleteByDrag`)
    // even after a drop on a part of the page that takes no drop, which would lose the text: a drop that nothing accepted, on something that
    // is not editable, is noted and that delete refused. And the drag is over here: Firefox sends the drag end to the dragged text, which a
    // move has just removed, so it may never reach this editor.
    this.listen(document, "drop", (e) => {
      const target = e.target;
      if (!this.dragSource || (target instanceof Node && this.element.contains(target))) return;
      const editable = target instanceof HTMLElement && (target.isContentEditable || target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement);
      if (!e.defaultPrevented && !editable) this.droppedNowhere = true;
      this.dragSource = null;
    });
    this.listen(this.element, "dragover", (e) => this.onDragOver(e as DragEvent));
    this.listen(this.element, "drop", (e) => this.onDrop(e as DragEvent));
    this.listen(this.element, "compositionstart", () => { this.composing = true; });
    this.listen(this.element, "compositionend", () => { this.composing = false; this.reconcileFromDom(); });
    this.listen(document, "selectionchange", () => {
      // A report of the selection the page had when the highlight went up (some engines report an earlier change late) is not the user's.
      if (this.shown && this.pageSelection().every((v, i) => v === this.shownAt[i])) return;
      this.dropShown();
      this.readSelection();
    });
    // Chromium reports a click's `selectionchange` before the caret has landed and not again, so the place a click ends up is read when
    // the pointer is released (the focus is in by then, so the read is allowed).
    this.listen(this.element, "pointerup", () => { this.dropShown(); this.readSelection(); });
    // Touching anything but a picture ends a held selection, so a tap beside the picture puts the caret there.
    this.listen(this.element, "pointerdown", (e) => { if (!((e as Event).target instanceof HTMLImageElement)) this.held = null; });
    // A triple click selects a block; Chrome and Safari run its end on to the start of the next one, Firefox does not. (A pointer event's
    // `detail` is always 0 in Chrome, so the mouse event, which counts the clicks, is the one to ask.)
    this.listen(this.element, "mouseup", (e) => {
      if ((e as MouseEvent).detail >= 3) {
        this.readSelection();
        const trimmed = endAtBlockEnd(this.engine.document, this.engine.selection);
        if (trimmed !== this.engine.selection) this.engine.setSelection(trimmed);
      }
    });
    this.observer.observe(this.element, { subtree: true, childList: true, characterData: true, attributes: true });
    if (options.autofocus) this.focus();
  }

  // ---- state ----------------------------------------------------------------------------------------------

  get doc(): Doc { return this.engine.document; }
  get selection(): Selection { return this.engine.selection; }
  /** Words and characters in the document and in the selection. */
  counts(): ReturnType<Engine["counts"]> { return this.engine.counts(); }
  /** The part of the page between two positions in the document, for drawing over it (a highlight) or scrolling to it. Null if it is not drawn. */
  rangeFor(from: Pos, to: Pos): Range | null {
    const a = domFromPos(this.element, from);
    const b = domFromPos(this.element, to);
    if (!a || !b) return null;
    const range = document.createRange();
    range.setStart(a.node, a.offset);
    range.setEnd(b.node, b.offset);
    return range;
  }
  get canUndo(): boolean { return this.engine.canUndo; }
  get canRedo(): boolean { return this.engine.canRedo; }
  /** Whether edits are refused: read-only, or disabled. */
  get readOnly(): boolean { return this.engine.readOnly; }
  /** Whether the editor is disabled: read-only and out of the tab order. */
  get disabled(): boolean { return this.isDisabled; }

  /** Named commands and their state: `editor.commands.run("format.bold")`, `editor.commands.state("format.bold")`. */
  get commands(): Engine["commands"] { return this.engine.commands; }
  /** Interface items (toolbar buttons and the like) that the editor and its plugins offer. */
  get ui(): Engine["ui"] { return this.engine.ui; }
  /** Key chords and the commands they run. */
  get keymap(): Engine["keymap"] { return this.engine.keymap; }
  /** The current immutable state. */
  get snapshot(): Engine["snapshot"] { return this.engine.snapshot; }
  subscribe: Engine["subscribe"] = (listener) => this.engine.subscribe(listener);
  select: Engine["select"] = (selector, onChange, equals) => this.engine.select(selector, onChange, equals);
  /** Adds a plugin. Returns a function that removes it. */
  /** Adds a plugin, with its page-facing part if it has one. Returns what takes both away again. */
  use: Engine["use"] = (plugin) => {
    const remove = this.engine.use(plugin);
    const stop = this.engine.attempt(plugin.id, "its page part", () => plugin.view?.(this.viewHost), () => undefined);
    const undo = (): void => {
      if (!this.installed.delete(undo)) return;
      if (stop) this.engine.attempt(plugin.id, "taking its page part away", stop, undefined);
      remove();
    };
    this.installed.add(undo);
    return undo;
  };
  /** What takes each added plugin away again, so `destroy` can take away every one that is still in (a plugin's page part holds listeners on the window). */
  private readonly installed = new Set<() => void>();

  /** The document as HTML. `separator` goes between blocks (a newline makes it readable). */
  getHtml(separator = ""): string { return exportHtml(this.engine.document, separator, this.engine.exportOptions); }

  /** Addresses of remote images in the document, so the host can decide whether to show them. */
  remoteImages(): string[] {
    const found: string[] = [];
    const visit = (value: unknown): void => {
      if (Array.isArray(value)) value.forEach(visit);
      else if (value && typeof value === "object") {
        const node = value as { type?: string; src?: string };
        if (node.type === "image" && typeof node.src === "string" && /^https?:/i.test(node.src)) found.push(node.src);
        Object.values(value).forEach(visit);
      }
    };
    visit(this.engine.document.blocks);
    return found;
  }

  /** Sets the hint shown while the document is empty ("" for none). */
  setPlaceholder(text: string): void {
    if (text === "") {
      this.element.removeAttribute("aria-placeholder");
      this.element.style.removeProperty("--rte-placeholder");
    } else {
      this.element.setAttribute("aria-placeholder", text);
      // A CSS string: quoted, with quotes and backslashes escaped, and a line break as a line break.
      this.element.style.setProperty("--rte-placeholder", `"${text.replace(/[\\"]/g, "\\$&").replace(/\n/g, "\\A ")}"`);
    }
  }

  /** Replaces the whole document and empties the history. Reported to nobody as a `change`, like setting the value of a text field. */
  setHtml(html: string): void {
    this.replacing = true;
    try { this.engine.setDocument(importHtml(html, this.engine.importOptions)); } finally { this.replacing = false; }
    for (const resync of this.resyncs) resync();
  }

  /** Listens for `change`, `focus`, `blur` or `selection` (see `EditorEvents`). Returns a function that stops listening. */
  on<K extends keyof EditorEvents>(event: K, listener: EditorEvents[K]): () => void {
    const given = listener as (...args: unknown[]) => void;
    // A listener that throws is reported and does not stop the editor or the listeners after it.
    const call = (...args: unknown[]): void => this.engine.attempt(undefined, `your ${event} listener`, () => given(...args), undefined, "listener-failed");
    let last = event === "change" ? this.getHtml() : "";
    const resync = (): void => { if (event === "change") last = this.getHtml(); };
    const handler = (change: ViewChange): void => {
      if (this.replacing) return;
      if (event === "change") {
        if (!change.docChanged) return;
        const html = this.getHtml();
        if (html === last) return;
        last = html;
        call(html);
      } else if (event === "selection") {
        if (change.selectionChanged) call(this.selection);
      } else if (change.focusMoved && this.engine.snapshot.focused === (event === "focus")) call(this);
    };
    this.resyncs.add(resync);
    this.changeListeners.add(handler);
    return () => { this.resyncs.delete(resync); this.changeListeners.delete(handler); };
  }

  /** Read-only on or off. While the editor is disabled it stays read-only whatever this says. */
  setReadOnly(value: boolean): void {
    this.userReadOnly = value;
    this.applyAccess();
  }

  /** Disabled on or off. Disabled is read-only, not focusable and out of the tab order. */
  setDisabled(value: boolean): void {
    this.isDisabled = value;
    this.applyAccess();
  }

  /**
   * The page attributes that say what the editor allows: editable, read-only (focusable, `aria-readonly`) or disabled (not
   * focusable, `aria-disabled`). Only the attributes this sets are touched; a `tabindex` the page gave is its own.
   */
  private applyAccess(): void {
    const el = this.element;
    const off = this.userReadOnly || this.isDisabled;
    this.engine.setReadOnly(off);
    el.setAttribute("contenteditable", off ? "false" : "true");
    if (this.userReadOnly && !this.isDisabled) el.setAttribute("aria-readonly", "true"); else el.removeAttribute("aria-readonly");
    if (this.isDisabled) el.setAttribute("aria-disabled", "true"); else el.removeAttribute("aria-disabled");
    // A read-only page is still a place to be: reachable by Tab, so it can be selected in and copied from. A disabled one is not.
    if (off && !this.isDisabled) { if (!el.hasAttribute("tabindex")) { el.setAttribute("tabindex", "0"); this.ownTabindex = true; } }
    else if (this.ownTabindex) { el.removeAttribute("tabindex"); this.ownTabindex = false; }
    if (this.isDisabled) {
      if (el.hasAttribute("tabindex")) { this.savedTabindex = el.getAttribute("tabindex"); el.removeAttribute("tabindex"); }
      if (el.contains(el.ownerDocument.activeElement)) (el.ownerDocument.activeElement as HTMLElement | null)?.blur();
    } else if (this.savedTabindex !== null) { el.setAttribute("tabindex", this.savedTabindex); this.savedTabindex = null; }
    // The page parts of plugins (table grips, the image handle) draw only while editing is allowed, so they are told it changed.
    for (const listener of [...this.changeListeners]) listener({ docChanged: false, selectionChanged: false, focusMoved: false });
  }

  /** Calls back after the document or selection changed, once per turn. Same as `subscribe`, kept for older callers. */
  onChange(listener: Listener): () => void {
    return this.engine.subscribe(() => listener(this));
  }

  destroy(): void {
    for (const undo of [...this.installed].reverse()) undo();
    this.highlights.clear();
    for (const cleanup of this.cleanups) cleanup();
    this.cleanups.length = 0;
    this.observer.disconnect();
    // The page is left as plain content, not as an editing surface that no longer has an editor behind it.
    for (const name of ["contenteditable", "role", "aria-multiline"]) this.element.removeAttribute(name);
    this.element.style.whiteSpace = "";
  }

  /** Puts the keyboard focus in the editor and the caret or selection back where the editor has it. */
  focus(): void {
    this.element.focus();
    this.writeSelection();
  }

  /** Sets the selection from two DOM points (used by hosts and tests). */
  selectDom(anchorNode: Node, anchorOffset: number, focusNode: Node, focusOffset: number): void {
    const domSel = document.getSelection();
    domSel?.setBaseAndExtent(anchorNode, anchorOffset, focusNode, focusOffset);
    this.readSelection(true);
  }

  selectAll(): void {
    // From the document, not from the page: the containers are known without looking at every element.
    const doc = this.engine.document;
    const sel = { anchor: startOf(doc), focus: endOf(doc) };
    // In a document drawn in groups the browser would lay out every group to show a selection that runs through all of them (a second or
    // two at 50,000 blocks). The model has the selection at once and the page shows it as a highlight, which costs nothing for what is
    // off screen; the page's own selection is written when something needs it (see `flushShown`).
    const grouped = this.element.firstElementChild?.hasAttribute("data-rte-group") && this.element.contains(document.activeElement) && (globalThis as { CSS?: { highlights?: unknown } }).CSS?.highlights;
    if (!grouped) { this.setSelection(sel); return; }
    this.reading = true;
    try { this.setSelection(sel); } finally { this.reading = false; }
    this.highlights.set("rte-selection", [{ from: sel.anchor, to: sel.focus }]);
    this.shown = true;
    this.shownAt = this.pageSelection();
  }

  /** The page's selection as the points it names (nodes and offsets), to tell whether it has moved. */
  private pageSelection(): readonly unknown[] {
    const s = document.getSelection();
    return s ? [s.anchorNode, s.anchorOffset, s.focusNode, s.focusOffset] : [];
  }
  private shownAt: readonly unknown[] = [];

  /** Set while a select all of a very long document is shown as a highlight and not yet written to the page. */
  private shown = false;

  /** The page's selection is going to be used (a key that moves it, an action that reads it): write the one the editor holds. */
  private flushShown(): void {
    if (!this.shown) return;
    this.dropShown();
    this.writeSelection();
  }

  /** The highlight is over: the selection changed, or the page's own selection took over. */
  private dropShown(): void {
    if (!this.shown) return;
    this.shown = false;
    this.highlights.set("rte-selection", []);
  }

  // ---- commands -------------------------------------------------------------------------------------------

  toggle(mark: MarkType): void {
    const names = { bold: "format.bold", italic: "format.italic", underline: "format.underline", strike: "format.strike", code: "format.code", sup: "format.superscript", sub: "format.subscript", highlight: "format.highlight" } as const;
    if (mark in names) this.engine.commands.run(names[mark as keyof typeof names]);
  }

  undo(): void { this.engine.undo(); }
  redo(): void { this.engine.redo(); }

  /** Pastes raw clipboard data through the same pipeline a paste event uses. */
  paste(data: ClipboardData): void {
    this.engine.refresh();
    const doc = this.engine.document;
    const { anchor, focus } = this.engine.selection;
    // Into a code block, the clipboard's own plain text goes in as it is, so indentation and blank lines are kept. Plugins still see it first.
    if (data.text && pathKey(anchor.path) === pathKey(focus.path) && getBlock(doc, focus.path)?.type === "pre") {
      const text = data.text.replace(/\r\n?/g, "\n");
      for (const handler of this.engine.pasteHandlers) {
        const taken = handler(data);
        if (taken) { this.insertSettled(taken); return; }
      }
      const options = this.engine.importOptions;
      const max = options.maxInputLength ?? Number.POSITIVE_INFINITY;
      if (text.length > max) { options.onLimit?.({ limit: "maxInputLength", max, length: text.length }); return; }
      this.apply("paste", (d, sel) => insertText(d, sel, text, []));
      return;
    }
    let blocks = pasteBlocks(data, this.engine.pasteHandlers, this.engine.importOptions);
    if (blocks.length === 0) return;
    const inTable = cellChain(doc, focus.path).length > 0;
    // Plain text with tabs, pasted into a table, is cells (when the tables plugin is there to read it so).
    if (inTable && !data.html?.trim() && data.text) blocks = this.engine.behaviors.cell?.pasteText?.(data.text) ?? blocks;
    // One copied cell pastes as text, except over a range of cells, which it fills (the paste pipeline has taken the cell's table away).
    if (inTable && blocks.length === 1 && blocks[0]?.type !== "table" && data.html && !sameCells(cellChain(doc, anchor.path), cellChain(doc, focus.path))) {
      const options = this.engine.importOptions;
      const cell = importBlocks(data.html, { ...options, styles: "semantic", relativeImages: options.pasteRelativeImages ?? false });
      if (cell.length === 1 && cell[0]?.type === "table") blocks = cell;
    }
    this.insertSettled(blocks);
  }

  /**
   * Inserts blocks after the plugins that change pasted blocks have had their say (the image policy, say). If none of them
   * takes time, this is synchronous; if one does (an upload), the paste waits for it.
   */
  private insertSettled(blocks: readonly Block[]): void {
    let result: readonly Block[] | Promise<readonly Block[]> = blocks;
    for (const transform of this.engine.pasteTransforms) result = result instanceof Promise ? result.then(transform) : transform(result);
    if (result instanceof Promise) {
      this.engine.refresh();
      const at = this.engine.selection;
      void result.then((settled) => {
        this.apply("paste", (doc) => insertBlocks(doc, { anchor: clampPos(doc, at.anchor), focus: clampPos(doc, at.focus) }, settled, this.engine.behaviors));
      });
    } else {
      const settled = result;
      this.apply("paste", (doc, sel) => insertBlocks(doc, sel, settled, this.engine.behaviors));
    }
  }

  // ---- plumbing -------------------------------------------------------------------------------------------

  private listen(target: EventTarget, type: string, handler: (event: Event) => void): void {
    target.addEventListener(type, handler);
    this.cleanups.push(() => target.removeEventListener(type, handler));
  }

  /** Whether the document is past the size the editor is held to, so the warning is made once each time it grows past it. */
  private tooLong = false;

  private draw(): void {
    renderDoc(this.engine.document, this.element, { loadRemoteImages: this.loadRemoteImages, ...(this.messages ? { messages: this.messages } : {}) }, this.renderCache);
    const blocks = this.engine.document.blocks;
    const over = blocks.length > SUPPORTED_BLOCKS;
    if (over && !this.tooLong) this.engine.report({ code: "large-document", message: `The document has ${blocks.length} blocks; the editor is held to ${SUPPORTED_BLOCKS} (docs/MEASUREMENTS.md, "Very large documents"). It carries on, but loading and editing slow down in step with the size.` });
    this.tooLong = over;
    this.element.toggleAttribute("data-rte-empty", blocks.length === 1 && blocks[0]?.type === "p" && blocks[0].content.length === 0);
    // Changes drawing just made are not disturbances; throw their records away.
    this.observer.takeRecords();
    this.writeSelection();
  }

  private setSelection(sel: Selection): void {
    this.engine.setSelection({ anchor: clampPos(this.engine.document, sel.anchor), focus: clampPos(this.engine.document, sel.focus) });
  }

  /**
   * Brings the editor's selection up to date from the page. Only while the editor has the focus: when focus is somewhere else (a dialog,
   * a toolbar button) the page's selection is not the editor's business, and the editor keeps the selection it had.
   */
  /** Set while a selection is read when some point had to be moved to a text position. */
  private fellBack = false;

  /** The selection the editor holds while the page shows only a caret at its end (see `holdSelection`). */
  private held: Selection | null = null;

  private readSelection(force = false): void {
    this.flushShown();
    if (!force && !this.element.contains(document.activeElement)) return;
    const domSel = document.getSelection();
    if (!domSel || domSel.rangeCount === 0 || !domSel.anchorNode || !domSel.focusNode) return;
    if (!this.element.contains(domSel.anchorNode) || !this.element.contains(domSel.focusNode)) return;
    // A drag from cell to cell makes Firefox select one range per cell: the selection runs from the start of the first to the end of the last.
    const first = domSel.rangeCount > 1 ? domSel.getRangeAt(0) : undefined;
    const last = first ? domSel.getRangeAt(domSel.rangeCount - 1) : undefined;
    this.fellBack = false;
    const anchor = first ? this.posOf(first.startContainer, first.startOffset) : this.posOf(domSel.anchorNode, domSel.anchorOffset);
    const focus = last ? this.posOf(last.endContainer, last.endOffset) : this.posOf(domSel.focusNode, domSel.focusOffset);
    if (!anchor || !focus) return;
    if (this.held) {
      const end = this.held.focus;
      const at = (p: Pos): boolean => p.offset === end.offset && p.path.length === end.path.length && p.path.every((n, i) => n === end.path[i]);
      if (at(anchor) && at(focus)) return;
      this.held = null;
    }
    const doc = this.engine.document;
    // What the page reports is already on the page, so it must not be written back to it.
    this.reading = true;
    try {
      this.engine.setSelection({ anchor: clampPos(doc, anchor), focus: clampPos(doc, focus) });
    } finally {
      this.reading = false;
    }
    // A caret the browser put between blocks (before a rule, after a table) has been moved to the nearest text: show it there too.
    if (this.fellBack && isCollapsed(this.engine.selection)) this.writeSelection();
  }

  /**
   * A point on the page as a position in the document. Some browsers report a selection that spans whole blocks (select all, in Firefox)
   * as points on the editing surface itself, between its blocks, and one that spans table cells (a drag from cell to cell, in Firefox)
   * as points on a table row: those become the start of the block or cell after, or the end of the last one before the end of the node.
   */
  private posOf(node: Node, offset: number): Pos | null {
    const direct = node !== this.element ? posFromDom(this.element, node, offset) : null;
    if (direct || !(node instanceof Element)) return direct;
    const containers = (el: Element): Element[] => (el.hasAttribute("data-rte") ? [el, ...el.querySelectorAll("[data-rte]")] : [...el.querySelectorAll("[data-rte]")]);
    this.fellBack = true;
    // The first container at or after the point; a rule or an empty gap has none, so the next block's start is meant.
    let first: Element | undefined;
    for (let i = offset; i < node.children.length && !first; i++) first = containers(node.children[i] as Element)[0];
    if (first) return posFromDom(this.element, first, 0);
    const all = containers(node);
    if (all.length === 0 && node !== this.element) {
      // A point on something with no text in it (a rule): the start of whatever comes next, else the end of the last block.
      for (let from: Element | null = node; from && from !== this.element; from = from.parentElement) {
        for (let next = from.nextElementSibling; next; next = next.nextElementSibling) {
          const there = containers(next)[0];
          if (there) return posFromDom(this.element, there, 0);
        }
      }
      const every = [...this.element.querySelectorAll("[data-rte]")];
      const end = every[every.length - 1];
      return end ? posFromDom(this.element, end, end.childNodes.length) : null;
    }
    const last = all[all.length - 1];
    return last ? posFromDom(this.element, last, last.childNodes.length) : null;
  }

  private writeSelection(): void {
    const domSel = document.getSelection();
    if (!domSel || (document.activeElement !== this.element && !this.element.contains(document.activeElement))) return;
    const a = domFromPos(this.element, this.engine.selection.anchor);
    const f = domFromPos(this.element, this.engine.selection.focus);
    if (this.held && this.engine.selection !== this.held) this.held = null;
    if (a && f) domSel.setBaseAndExtent(this.held ? f.node : a.node, this.held ? f.offset : a.offset, f.node, f.offset);
  }

  /** Runs one edit as a history step. Edits of one kind in a row (typing, deleting) share a step. */
  private apply(kind: string, op: (doc: Doc, sel: Selection) => EditResult, join = false): boolean {
    return this.engine.apply(kind, op, join);
  }

  /** After an input method finishes, take the text it produced, and where it left the caret, from the DOM. */
  private reconcileFromDom(): void {
    this.readSelection();
    const path = this.engine.selection.focus.path;
    const container = containerAt(this.element, path);
    if (!container) return;
    const clone = container.cloneNode(true) as Element;
    clone.querySelectorAll("ul, ol, [data-rte-ph], [data-rte-check], [data-rte-caption]").forEach((n) => n.remove());
    const first = importBlocks(`<p>${clone.innerHTML}</p>`, { ...this.engine.importOptions, styles: "allowlist", keepEmptyBlocks: true })[0];
    if (!first || (first.type !== "p" && first.type !== "h")) return;
    if (JSON.stringify(first.content) === JSON.stringify(getContent(this.engine.document, path))) return;
    // The browser has already changed the DOM, so the caret is read from it before the model catches up.
    const domSel = document.getSelection();
    const raw = domSel?.focusNode && this.element.contains(domSel.focusNode) ? posFromDom(this.element, domSel.focusNode, domSel.focusOffset) : null;
    // A finished composition is a step of its own, not part of the typing before it.
    this.apply("compose", (doc) => {
      const next = setContent(doc, path, first.content);
      return { doc: next, selection: raw ? caret(clampPos(next, raw)) : caret(clampPos(next, this.engine.selection.focus)) };
    });
  }

  private onBeforeInput(event: InputEvent): void {
    if (this.composing || event.isComposing) return;
    if (this.engine.readOnly) { event.preventDefault(); return; }
    const type = event.inputType;
    // A phone keyboard takes a suggestion in two events a moment apart: it deletes the part of the word that changes, then types the new
    // part. People do not delete and type within 40 ms, so the typing joins the step of the deleting, and one undo puts the word back.
    const joins = type === "insertText" && this.deletedAt !== undefined && event.timeStamp - this.deletedAt < 40;
    this.deletedAt = type.startsWith("deleteContent") ? event.timeStamp : undefined;
    const handled = ((): boolean => {
      switch (type) {
        case "insertText": {
          const data = event.data ?? event.dataTransfer?.getData("text/plain") ?? "";
          if (data.includes("\n")) { this.paste({ text: data }); return true; }
          // A plugin may take typed text over (a list shortcut, say); its conversion is an undo step of its own.
          const taken = this.engine.triggerText(data);
          if (taken) {
            this.apply("pattern", () => taken);
            if (taken.storedMarks) this.engine.setStoredMarks(taken.storedMarks);
            return true;
          }
          this.apply("type", (doc, sel) => insertText(doc, sel, data, this.engine.storedMarks), joins);
          return true;
        }
        case "insertParagraph": this.apply("split", (doc, sel) => splitBlock(doc, sel, this.engine.behaviors)); return true;
        case "insertLineBreak": this.apply("break", insertLineBreak); return true;
        case "deleteContentBackward": this.apply("delete", (doc, sel) => deleteBackward(doc, sel, this.engine.behaviors)); return true;
        case "deleteContentForward": this.apply("delete", deleteForward); return true;
        case "deleteWordBackward": this.apply("delete", (doc, sel) => deleteWord(doc, sel, "backward", this.engine.behaviors)); return true;
        case "deleteWordForward": this.apply("delete", (doc, sel) => deleteWord(doc, sel, "forward", this.engine.behaviors)); return true;
        case "deleteHardLineBackward": this.apply("delete", (doc, sel) => deleteToEdge(doc, sel, "backward")); return true;
        case "deleteHardLineForward": this.apply("delete", (doc, sel) => deleteToEdge(doc, sel, "forward")); return true;
        // A soft line is a line as the page wraps it, so where it begins and ends is asked of the page.
        case "deleteSoftLineBackward": this.deleteVisualLine("backward"); return true;
        case "deleteSoftLineForward": this.deleteVisualLine("forward"); return true;
        case "deleteEntireSoftLine": this.deleteVisualLine("both"); return true;
        case "deleteContent": this.apply("delete", deleteSelection); return true;
        case "insertTranspose": this.apply("transpose", transposeChars); return true;
        case "insertFromYank": {
          const text = event.dataTransfer?.getData("text/plain") || event.data || "";
          if (text !== "") this.apply("type", (doc, sel) => insertText(doc, sel, text.replace(/\r?\n/g, " ")));
          return true;
        }
        case "deleteByCut": this.apply("cut", deleteSelection); return true;
        case "deleteByDrag": if (!this.droppedNowhere) this.apply("cut", deleteSelection); return true;
        case "historyUndo": this.undo(); return true;
        case "historyRedo": this.redo(); return true;
        case "formatBold": this.toggle("bold"); return true;
        case "formatItalic": this.toggle("italic"); return true;
        case "formatUnderline": this.toggle("underline"); return true;
        case "formatStrikeThrough": this.toggle("strike"); return true;
        case "insertReplacementText": {
          // A spelling correction replaces the word the browser targeted, which need not be where the caret is.
          // `||`, not `??`: a data transfer with no text must not turn a correction into a deletion.
          const text = event.dataTransfer?.getData("text/plain") || event.data || "";
          if (text === "") return true;
          const range = event.getTargetRanges()[0];
          const from = range ? posFromDom(this.element, range.startContainer, range.startOffset) : null;
          const to = range ? posFromDom(this.element, range.endContainer, range.endOffset) : null;
          // Its own undo step: one undo puts the word back as it was typed, and does not take the typing before it along.
          this.apply("replace", (doc, sel) => insertText(doc, from && to ? { anchor: from, focus: to } : sel, text));
          return true;
        }
        case "insertFromPaste": case "insertFromPasteAsQuotation": {
          const text = event.dataTransfer?.getData("text/plain");
          if (text) this.paste({ text, ...(event.dataTransfer?.getData("text/html") ? { html: event.dataTransfer.getData("text/html") } : {}) });
          return true;
        }
        default: {
          // Formatting the browser asks for by name (from a context menu, a spell checker, a screen reader) runs the matching command.
          const mapped = INPUT_COMMANDS[type];
          if (mapped && this.engine.commands.list().some((c) => c.name === mapped[0])) {
            const arg = mapped[1] === "data" ? (event.data ?? event.dataTransfer?.getData("text/plain") ?? "") : mapped[1] === "href" ? { href: event.data ?? "" } : mapped[1];
            this.engine.commands.run(mapped[0], arg);
            return true;
          }
          this.unhandled?.(type);
          return false;
        }
      }
    })();
    // Anything not handled above is blocked rather than left to the browser, which would edit the DOM behind the model's back.
    event.preventDefault();
    void handled;
  }

  /**
   * Deletes to the start or end of the line the caret is on as the page lays it out (or both, for the whole line). The page knows where
   * a line wraps; the browser's own selection movement is asked to move to the line boundary, and the result is read back as positions.
   * A selection is deleted as it is.
   */
  private deleteVisualLine(which: "backward" | "forward" | "both"): void {
    this.readSelection();
    const sel = this.engine.selection;
    if (!isCollapsed(sel)) { this.apply("delete", deleteSelection); return; }
    const domSel = document.getSelection();
    const at = domFromPos(this.element, sel.focus);
    if (!domSel || !at) { this.apply("delete", (doc, s) => deleteToEdge(doc, s, which === "forward" ? "forward" : "backward")); return; }
    const edge = (direction: "backward" | "forward"): Pos | null => {
      domSel.collapse(at.node, at.offset);
      domSel.modify("extend", direction, "lineboundary");
      const found = domSel.focusNode ? this.posOf(domSel.focusNode, domSel.focusOffset) : null;
      domSel.collapse(at.node, at.offset);
      return found;
    };
    const start = which === "forward" ? sel.focus : edge("backward") ?? { path: sel.focus.path, offset: 0 };
    const end = which === "backward" ? sel.focus : edge("forward") ?? sel.focus;
    // The line can run into the next container (a wrapped line ends where the block does); stay in this container.
    const clampedStart = start.path.join(".") === sel.focus.path.join(".") ? start : { path: sel.focus.path, offset: 0 };
    const clampedEnd = end.path.join(".") === sel.focus.path.join(".") ? end : { path: sel.focus.path, offset: inlineLength(getContent(this.engine.document, sel.focus.path)) };
    this.apply("delete", (doc) => deleteSelection(doc, { anchor: clampedStart, focus: clampedEnd }));
  }

  private onPaste(event: ClipboardEvent): void {
    event.preventDefault();
    if (this.engine.readOnly) return;
    const clipboard = event.clipboardData;
    if (!clipboard) return;
    const html = clipboard.getData("text/html");
    const text = clipboard.getData("text/plain");
    const rtf = clipboard.getData("text/rtf");
    if (!html && !text && clipboard.files.length > 0) {
      void this.pasteFiles([...clipboard.files]);
      return;
    }
    this.paste({
      ...(html ? { html } : {}), ...(text ? { text } : {}), ...(rtf ? { rtf } : {}),
      types: [...clipboard.types],
    });
  }

  /** What copy, cut and drag write: the model's own HTML and text, then whatever formats plugins add. */
  private copyFormats(): Record<string, string> {
    const blocks = extractSelection(this.engine.document, this.engine.selection);
    const formats: Record<string, string> = { "text/html": exportHtml({ blocks }, "", this.engine.exportOptions), "text/plain": selectedText(this.engine.document, this.engine.selection) };
    for (const formatter of this.engine.copyFormatters) {
      let added: Readonly<Record<string, string>> | undefined;
      added = formatter(blocks);
      for (const [type, value] of Object.entries(added ?? {})) if (/^[a-z]+\/[a-z0-9.+-]+$/i.test(type) && typeof value === "string") formats[type] = value;
    }
    return formats;
  }

  /** Copy and cut write the model's own HTML and text, not the page's markup. */
  private onCopy(event: ClipboardEvent, cut: boolean): void {
    if (!this.shown) this.readSelection();
    if (isCollapsed(this.engine.selection) || !event.clipboardData) return;
    event.preventDefault();
    for (const [type, value] of Object.entries(this.copyFormats())) event.clipboardData.setData(type, value);
    if (cut && !this.engine.readOnly) this.apply("cut", deleteSelection);
  }

  private onDragStart(event: DragEvent): void {
    // Dragging a picture drags that picture, whatever selection the browser made when it was pressed.
    const dragged = event.target;
    if (dragged instanceof HTMLImageElement && this.element.contains(dragged) && dragged.parentNode) {
      const at = posFromDom(this.element, dragged.parentNode, [...dragged.parentNode.childNodes].indexOf(dragged as ChildNode));
      if (at) this.engine.setSelection(imageSelection(at.path, at.offset));
    } else this.readSelection();
    if (isCollapsed(this.engine.selection) || !event.dataTransfer) return;
    for (const [type, value] of Object.entries(this.copyFormats())) event.dataTransfer.setData(type, value);
    event.dataTransfer.effectAllowed = this.engine.readOnly ? "copy" : "copyMove";
    this.dragSource = this.engine.selection;
    this.droppedNowhere = false;
  }

  private onDragOver(event: DragEvent): void {
    if (this.engine.readOnly) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = this.dragSource && !(event.ctrlKey || event.altKey) ? "move" : "copy";
  }

  private onDrop(event: DragEvent): void {
    event.preventDefault();
    const source = this.dragSource;
    this.dragSource = null;
    if (this.engine.readOnly || !event.dataTransfer) return;
    const target = this.positionAt(event.clientX, event.clientY);
    if (!target) return;
    if (source) {
      this.apply("drop", (doc) => moveSelection(doc, source, target, event.ctrlKey || event.altKey, this.engine.behaviors));
      return;
    }
    this.setSelection(caret(target));
    const data = event.dataTransfer;
    const html = data.getData("text/html");
    const text = data.getData("text/plain");
    if (html || text) this.paste({ ...(html ? { html } : {}), ...(text ? { text } : {}), types: [...data.types] });
    else void this.pasteFiles([...data.files]);
  }

  /** The document position under a screen point, using whichever caret-from-point call the browser has. */
  private positionAt(x: number, y: number): Pos | null {
    const doc = document as Document & {
      caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
      caretRangeFromPoint?: (x: number, y: number) => Range | null;
    };
    const point = doc.caretPositionFromPoint?.(x, y);
    const range = point ? null : doc.caretRangeFromPoint?.(x, y);
    const node = point?.offsetNode ?? range?.startContainer;
    const offset = point?.offset ?? range?.startOffset;
    if (!node || offset === undefined || !this.element.contains(node)) return null;
    const pos = posFromDom(this.element, node, offset);
    return pos ? clampPos(this.engine.document, pos) : null;
  }

  /** Pasted and dropped files go to the plugins that handle files (the image policy, say). Without one they are ignored. */
  private async pasteFiles(files: readonly File[]): Promise<void> {
    for (const handler of this.engine.fileHandlers) {
      const blocks = await handler(files);
      if (blocks && blocks.length > 0) {
        this.apply("paste", (doc, sel) => insertBlocks(doc, sel, blocks, this.engine.behaviors));
        return;
      }
    }
  }

  /** Keys go through the key map: a chord bound to a command runs it, and the event is stopped if the command changed something. */
  private onKeyDown(event: KeyboardEvent): void {
    if (this.composing || event.isComposing) return;
    if (this.shown && /^(Arrow|Home$|End$|Page)/.test(event.key)) this.flushShown();
    if (this.engine.handleKey(event)) { event.preventDefault(); return; }
    this.keyAtDocumentEdge(event);
  }

  /**
   * Backspace at the very start of the document, and Delete at the very end, change something here (a code block or heading becomes a
   * paragraph, a rule goes) but there is nothing for the browser to delete, so WebKit sends no input event for them. They are handled
   * from the key instead.
   */
  private keyAtDocumentEdge(event: KeyboardEvent): void {
    if ((event.key !== "Backspace" && event.key !== "Delete") || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || this.engine.readOnly) return;
    this.engine.refresh();
    const sel = this.engine.selection;
    if (!isCollapsed(sel)) return;
    const paths = containerPaths(this.engine.document);
    const edge = paths[event.key === "Backspace" ? 0 : paths.length - 1];
    const here = sel.focus;
    if (!edge || pathKey(here.path) !== pathKey(edge) || here.offset !== (event.key === "Backspace" ? 0 : inlineLength(getContent(this.engine.document, edge)))) return;
    event.preventDefault();
    if (event.key === "Backspace") this.apply("delete", (doc, s) => deleteBackward(doc, s, this.engine.behaviors));
    else this.apply("delete", deleteForward);
  }
}
