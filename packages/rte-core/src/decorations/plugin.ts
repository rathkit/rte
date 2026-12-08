// Named highlights on text that follow edits, as a plugin. They are never part of the document: not in the HTML, not in the
// history. For each version of the document a highlight remembers where it was, so undo puts it back exactly.
// EXPERIMENTAL: this surface can still change until the plugin API is frozen.
import type { Unsubscribe } from "../commands.ts";
import type { Doc } from "../model.ts";
import { inlineLength } from "../model.ts";
import { comparePath, containerPaths, getContent, isCollapsed, pathKey, type Pos, type Selection } from "../path.ts";
import type { EditorHandle, Plugin, ViewHost } from "../plugin.ts";
import { mapSpans, type Span } from "./map.ts";
import { findSpan, saveSpan, type SavedHighlight } from "./saved.ts";

/** The plugin id of `decorations()`. */
export const DECORATIONS_ID = "rathkit.decorations";

/** Highlights drawn at most this many to a layer. */
const MOST_PAINTED = 2000;

/** The highlights under one name. Draw them by styling `::highlight(name)`. Experimental. */
export interface DecorationLayer {
  /** Highlights the text between two positions under `id`, replacing what the id had. False when the range is empty or outside the document, or the plugin is not in an editor. */
  set(id: string, from: Pos, to: Pos): boolean;
  /** Where the highlight is now; null when there is none under this id, or its text is gone. */
  get(id: string): Span | null;
  /** The ids whose highlight holds this position, both ends included. */
  at(pos: Pos): string[];
  /** Takes the highlight away for good. False when there was none. */
  delete(id: string): boolean;
  /** The highlight as data to store; null when its text is gone, so keep what you saved before. */
  save(id: string): SavedHighlight | null;
  /** Puts a saved highlight back on its words. False when they cannot be found, and then nothing changes. */
  restore(id: string, saved: SavedHighlight): boolean;
  /** Called once per turn with the ids that edits moved, lost or brought back. Your own calls are not reported. */
  subscribe(listener: (changed: readonly string[]) => void): Unsubscribe;
}

/** The decorations plugin: one for each editor. Experimental. */
export interface Decorations extends Plugin {
  /** The highlights under a name, which is also the CSS highlight name. The same object each time. */
  layer(name: string): DecorationLayer;
}

interface Mark {
  at: Span | null;
  /** Where it was in other versions of the document. */
  readonly seen: WeakMap<Doc, Span | null>;
}
interface Layer {
  readonly api: DecorationLayer;
  readonly marks: Map<string, Mark>;
  readonly listeners: Set<(changed: readonly string[]) => void>;
  readonly changed: Set<string>;
}

const order = (a: Pos, b: Pos): number => comparePath(a.path, b.path) || a.offset - b.offset;
const same = (a: Span | null, b: Span | null): boolean => a === b || (!!a && !!b && order(a.from, b.from) === 0 && order(a.to, b.to) === 0);

/** The decorations plugin: highlights that follow edits, drawn without changing the document. Make one for each editor. Experimental. */
export function decorations(): Decorations {
  const layers = new Map<string, Layer>();
  let editor: EditorHandle | undefined;
  /** The document the positions belong to. */
  let mapped: Doc | undefined;
  /** In a page, the selection as of the last change seen: what an edit replaced. */
  let selected: Selection | undefined;
  let telling = false;
  /** The page the highlights are drawn in, when there is one. */
  let page: ViewHost | undefined;
  let queued = false;

  const paint = (): void => {
    queued = false;
    for (const [name, layer] of layers) page?.highlight(name, [...layer.marks.values()].flatMap((mark) => mark.at ?? []).slice(0, MOST_PAINTED));
  };
  /** Draws again once the page is up to date, however many calls asked. */
  const repaint = (): void => {
    if (!page || queued) return;
    queued = true;
    queueMicrotask(paint);
  };

  const tell = (): void => {
    telling = false;
    for (const layer of layers.values()) {
      if (layer.changed.size === 0) continue;
      const ids = [...layer.changed];
      layer.changed.clear();
      for (const listener of [...layer.listeners]) {
        try { listener(ids); } catch (error) { editor?.report({ code: "listener-failed", plugin: DECORATIONS_ID, message: `A highlight listener failed: ${String(error)}`, error }); }
      }
    }
  };

  /** Brings every highlight to the current document. Whoever asks first, the answer is the same. */
  const sync = (): void => {
    const snapshot = editor?.snapshot;
    const doc = snapshot?.doc;
    const from = mapped;
    if (!snapshot || !doc || !from || doc === from) return;
    mapped = doc;
    // An edit that left a caret and can be undone is a person's: it replaced what was selected.
    const hint = selected && snapshot.canUndo && isCollapsed(snapshot.selection) ? { selection: selected, caret: snapshot.selection.focus } : undefined;
    const pending: { layer: Layer; id: string; mark: Mark; at: Span }[] = [];
    const move = (layer: Layer, id: string, mark: Mark, next: Span | null): void => {
      if (same(mark.at, next)) return;
      mark.at = next;
      layer.changed.add(id);
    };
    for (const layer of layers.values()) {
      for (const [id, mark] of layer.marks) {
        mark.seen.set(from, mark.at);
        if (mark.seen.has(doc)) move(layer, id, mark, mark.seen.get(doc) ?? null);
        else if (mark.at) pending.push({ layer, id, mark, at: mark.at });
      }
    }
    const next = mapSpans(from, doc, pending.map((p) => p.at), hint);
    pending.forEach((p, i) => move(p.layer, p.id, p.mark, next[i] ?? null));
    if (!telling && [...layers.values()].some((l) => l.changed.size > 0)) {
      telling = true;
      queueMicrotask(tell);
    }
  };

  const inside = (doc: Doc, pos: Pos): boolean => {
    const key = pathKey(pos.path);
    return containerPaths(doc).some((path) => pathKey(path) === key) && pos.offset >= 0 && pos.offset <= inlineLength(getContent(doc, pos.path));
  };

  const make = (): Layer => {
    const marks = new Map<string, Mark>();
    const listeners = new Set<(changed: readonly string[]) => void>();
    const changed = new Set<string>();
    const current = (id: string): Span | null => { sync(); return marks.get(id)?.at ?? null; };
    // A highlight the app places starts with no past, so an older version cannot overrule it.
    const put = (id: string, at: Span): boolean => {
      marks.set(id, { at, seen: new WeakMap() });
      changed.delete(id);
      repaint();
      return true;
    };
    const api: DecorationLayer = {
      set(id, a, b) {
        sync();
        const doc = editor?.snapshot.doc;
        if (!doc || !inside(doc, a) || !inside(doc, b) || order(a, b) === 0) return false;
        return put(id, order(a, b) < 0 ? { from: a, to: b } : { from: b, to: a });
      },
      get: current,
      at(pos) {
        sync();
        return [...marks].filter(([, { at }]) => at && order(at.from, pos) <= 0 && order(pos, at.to) <= 0).map(([id]) => id);
      },
      delete(id) {
        changed.delete(id);
        repaint();
        return marks.delete(id);
      },
      save(id) {
        const at = current(id);
        const doc = editor?.snapshot.doc;
        return at && doc ? saveSpan(doc, at) : null;
      },
      restore(id, saved) {
        sync();
        const doc = editor?.snapshot.doc;
        const found = doc ? findSpan(doc, saved) : null;
        return found ? put(id, found) : false;
      },
      subscribe(listener) {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
      },
    };
    return { api, marks, listeners, changed };
  };

  return {
    id: DECORATIONS_ID,
    api: "1",
    layer(name) {
      if (!/^[A-Za-z_-][\w-]*$/.test(name)) throw new Error(`"${name}" cannot be the name of a highlight: use letters, digits, - and _.`);
      let layer = layers.get(name);
      if (!layer) layers.set(name, (layer = make()));
      return layer.api;
    },
    setup(host) {
      if (editor) throw new Error("One decorations() belongs to one editor; call it again for each.");
      editor = host.editor;
      mapped = host.editor.snapshot.doc;
      // Without a page nothing else says when to look; a read looks too.
      const stop = host.editor.subscribe(() => sync());
      return () => {
        stop();
        editor = undefined;
        mapped = undefined;
        for (const layer of layers.values()) layer.marks.clear();
      };
    },
    // In a page each change is seen as it happens, with what the person had selected, and the highlights are drawn.
    view(host) {
      if ((host.engine as EditorHandle) !== editor) return undefined;
      page = host;
      selected = host.engine.selection;
      let redrawn = false;
      const stopMapping = host.engine.onTransaction((_snapshot, _previous, change) => {
        if (change.docChanged) redrawn = true;
        sync();
        selected = host.engine.selection;
      });
      // Drawing waits until the editor has drawn the change, which the transaction hook may run before.
      const stopDrawing = host.engine.subscribe(() => {
        if (redrawn) paint();
        redrawn = false;
      });
      repaint();
      return () => {
        stopMapping();
        stopDrawing();
        for (const name of layers.keys()) host.highlight(name, []);
        page = undefined;
        selected = undefined;
      };
    },
  };
}
