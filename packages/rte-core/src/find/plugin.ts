// Find and replace as a plugin. The search lives in the editor's state (so an interface reads it from the snapshot): the command
// `find.set` reports it, with every match and which one is selected. It uses only what any plugin gets from the host.
import type { CommandDef } from "../commands.ts";
import type { EditorSnapshot } from "../engine.ts";
import type { Plugin } from "../plugin.ts";
import { clampPos } from "../path.ts";
import { currentMatch, findMatches, moveScope, replaceMatches, replaceOne, scopeOf, selectMatch, stepFrom, type Match, type Scope } from "./find.ts";

/** The id of the find plugin: its state is `snapshot.plugins[FIND_ID]`. */
export const FIND_ID = "rathkit.find";

/** Matches painted at most this many at a time: a search for "e" in a long document should not make a million ranges. */
const MOST_PAINTED = 2000;

interface FindState {
  readonly query: string;
  readonly matchCase: boolean;
  readonly wholeWord: boolean;
  /** Letters match with or without their accents. */
  readonly foldAccents: boolean;
  /** The stretch a search limited to the selection looks inside, and the document it was taken in: any other document and it no longer holds. */
  readonly scope?: { readonly doc: unknown; readonly from: Scope["from"]; readonly to: Scope["to"] } | undefined;
  readonly open: boolean;
  /** How many times it has been asked to open, so an interface can move the focus into it again when it is asked while already open. */
  readonly opens: number;
  /** How many times stepping to the next or previous match had to wrap round the end of the document, so an interface can say so. */
  readonly wraps: number;
}
const initial: FindState = { query: "", matchCase: false, wholeWord: false, foldAccents: false, open: false, opens: 0, wraps: 0 };

/** What `find.set` reports: the search, every match in order, and the index of the match that is selected (-1 for none). */
export interface FindInfo extends Omit<FindState, "scope"> {
  /** The search is limited to the stretch that was selected when this was switched on. It ends when the document is edited by anything but replacing here. */
  readonly inSelection: boolean;
  readonly matches: readonly Match[];
  readonly index: number;
}

const stateOf = (snap: EditorSnapshot): FindState => (snap.plugins[FIND_ID] as FindState | undefined) ?? initial;
/** The stretch the search is limited to, while it still holds (the document is the one it was taken in). */
const scopeIn = (snap: EditorSnapshot): Scope | undefined => {
  const { scope } = stateOf(snap);
  return scope && scope.doc === snap.doc ? { from: scope.from, to: scope.to } : undefined;
};

/**
 * The find and replace plugin: case and whole-word options, next and previous, replace one or all in one undo step. It is in the
 * standard editor.
 */
export function find(): Plugin {
  return {
    id: FIND_ID,
    api: "1",
    setup(host) {
      // Matches are worked out once for a document and a search, however many times the state is read.
      let memo: { doc: unknown; query: string; matchCase: boolean; wholeWord: boolean; foldAccents: boolean; scope: unknown; matches: readonly Match[] } | undefined;
      const matchesOf = (snap: EditorSnapshot): readonly Match[] => {
        const s = stateOf(snap);
        const scope = s.scope && s.scope.doc === snap.doc ? s.scope : undefined;
        if (memo && memo.doc === snap.doc && memo.query === s.query && memo.matchCase === s.matchCase && memo.wholeWord === s.wholeWord && memo.foldAccents === s.foldAccents && memo.scope === scope) return memo.matches;
        memo = { doc: snap.doc, query: s.query, matchCase: s.matchCase, wholeWord: s.wholeWord, foldAccents: s.foldAccents, scope, matches: findMatches(snap.doc, { ...s, scope: scopeIn(snap) }) };
        return memo.matches;
      };
      let info: { snap: { doc: unknown; plugin: unknown; sel: unknown }; value: FindInfo } | undefined;
      const infoOf = (snap: EditorSnapshot): FindInfo => {
        const key = { doc: snap.doc, plugin: snap.plugins[FIND_ID], sel: snap.selection };
        if (info && info.snap.doc === key.doc && info.snap.plugin === key.plugin && info.snap.sel === key.sel) return info.value;
        const { scope: _scope, ...s } = stateOf(snap);
        const matches = matchesOf(snap);
        info = { snap: key, value: { ...s, inSelection: scopeIn(snap) !== undefined, matches, index: currentMatch(matches, snap.selection) } };
        return info.value;
      };

      const def = <A, V>(d: CommandDef<A, V>): void => host.command(d);
      def<void, never>({
        name: "find.open", label: "Find and replace", mutates: false,
        run: (ctx) => { const now = stateOf(ctx.snapshot); ctx.setPluginState(FIND_ID, { ...now, open: true, opens: now.opens + 1 }); return true; },
        state: (snap) => ({ active: stateOf(snap).open }),
      });
      // The toolbar button: opens it, or closes it when it is open.
      def<void, never>({
        name: "find.toggle", label: "Find and replace", mutates: false,
        run: (ctx) => {
          const now = stateOf(ctx.snapshot);
          if (now.open) { ctx.setPluginState(FIND_ID, { ...now, open: false }); ctx.focus(); } else ctx.setPluginState(FIND_ID, { ...now, open: true, opens: now.opens + 1 });
          return true;
        },
        state: (snap) => ({ active: stateOf(snap).open }),
      });
      def<void, never>({
        name: "find.close", label: "Close find", mutates: false,
        run: (ctx) => {
          if (!stateOf(ctx.snapshot).open) return false;
          ctx.setPluginState(FIND_ID, { ...stateOf(ctx.snapshot), open: false });
          ctx.focus();
          return true;
        },
      });
      def<Partial<Pick<FindState, "query" | "matchCase" | "wholeWord" | "foldAccents">> & { readonly inSelection?: boolean } | undefined, FindInfo>({
        name: "find.set", label: "Search", mutates: false,
        run: (ctx, arg) => {
          const now = stateOf(ctx.snapshot);
          // Switching "in selection" on takes the range selected now (a caret is no range, so it stays off); switching it off, or on again while it holds, changes nothing else.
          let scope = now.scope;
          if (arg?.inSelection === false) scope = undefined;
          else if (arg?.inSelection === true && !scopeIn(ctx.snapshot)) {
            const taken = scopeOf(ctx.snapshot.doc, ctx.snapshot.selection);
            scope = taken ? { doc: ctx.snapshot.doc, from: taken.from, to: taken.to } : undefined;
          }
          const next: FindState = {
            ...now,
            ...(typeof arg?.query === "string" ? { query: arg.query } : {}),
            ...(typeof arg?.matchCase === "boolean" ? { matchCase: arg.matchCase } : {}),
            ...(typeof arg?.wholeWord === "boolean" ? { wholeWord: arg.wholeWord } : {}),
            ...(typeof arg?.foldAccents === "boolean" ? { foldAccents: arg.foldAccents } : {}),
            scope,
          };
          ctx.setPluginState(FIND_ID, next);
          return true;
        },
        state: (snap) => ({ value: infoOf(snap) }),
      });
      const step = (direction: "next" | "previous"): CommandDef<void, never> => ({
        name: direction === "next" ? "find.next" : "find.previous", label: direction === "next" ? "Find next" : "Find previous", mutates: false,
        run: (ctx) => {
          const matches = matchesOf(ctx.snapshot);
          if (matches.length === 0) return false;
          const { index, wrapped } = stepFrom(ctx.snapshot.doc, matches, ctx.snapshot.selection, direction);
          if (wrapped) ctx.setPluginState(FIND_ID, { ...stateOf(ctx.snapshot), wraps: stateOf(ctx.snapshot).wraps + 1 });
          return ctx.apply("find", (doc, sel) => selectMatch(doc, matches, index, sel)) || true;
        },
        state: (snap) => ({ enabled: matchesOf(snap).length > 0 }),
      });
      def(step("next"));
      def(step("previous"));
      def<{ readonly with?: string } | undefined, never>({
        name: "find.replace", label: "Replace",
        run: (ctx, arg) => {
          const text = typeof arg?.with === "string" ? arg.with : "";
          const matches = matchesOf(ctx.snapshot);
          const at = currentMatch(matches, ctx.snapshot.selection);
          if (at === -1) {
            // Nothing selected yet: the first press finds the next one, the second replaces it.
            if (matches.length === 0) return false;
            const { index, wrapped } = stepFrom(ctx.snapshot.doc, matches, ctx.snapshot.selection, "next");
            if (wrapped) ctx.setPluginState(FIND_ID, { ...stateOf(ctx.snapshot), wraps: stateOf(ctx.snapshot).wraps + 1 });
            return ctx.apply("find", (doc, sel) => selectMatch(doc, matches, index, sel)) || true;
          }
          const match = matches[at] as Match;
          const scope = scopeIn(ctx.snapshot);
          let replaced: unknown;
          const changed = ctx.apply("replace", (doc) => { const result = replaceOne(doc, match, text); replaced = result.doc; return result; });
          // The range stays with the text: its end moves with what was replaced before it, and it now holds in the new document.
          if (changed && scope) ctx.setPluginState(FIND_ID, { ...stateOf(ctx.snapshot), scope: { doc: replaced, ...moveScope(scope, [match], text) } });
          return changed;
        },
        state: (snap) => ({ enabled: matchesOf(snap).length > 0 }),
      });
      def<{ readonly with?: string } | undefined, never>({
        name: "find.replaceAll", label: "Replace all",
        run: (ctx, arg) => {
          const matches = matchesOf(ctx.snapshot);
          if (matches.length === 0) return false;
          const text = typeof arg?.with === "string" ? arg.with : "";
          const scope = scopeIn(ctx.snapshot);
          let replaced: unknown;
          // The text may be shorter now: keep both ends of the selection inside it.
          const changed = ctx.apply("replace", (doc, sel) => { const next = replaceMatches(doc, matches, text); replaced = next; return { doc: next, selection: { anchor: clampPos(next, sel.anchor), focus: clampPos(next, sel.focus) } }; });
          if (changed && scope) ctx.setPluginState(FIND_ID, { ...stateOf(ctx.snapshot), scope: { doc: replaced, ...moveScope(scope, matches, text) } });
          return changed;
        },
        state: (snap) => ({ enabled: matchesOf(snap).length > 0 }),
      });
      host.keybinding({ key: "Mod-f", command: "find.open" });
      host.ui("toolbar.main", { kind: "toggle", id: "find", command: "find.toggle", icon: "search", group: "insert", order: 5 });
    },
    // In a page the matches are painted while the search is open, as `::highlight(rte-find)` and `::highlight(rte-find-current)`.
    view(host) {
      let drawn = false;
      const clear = (): void => {
        if (!drawn) return;
        drawn = false;
        host.highlight("rte-find", []);
        host.highlight("rte-find-current", []);
      };
      // Told once the page has been redrawn, and also when only the search changed.
      const stop = host.engine.subscribe((snap) => {
        if (!stateOf(snap).open) return clear();
        const { matches, index } = host.engine.commands.state("find.set").value as FindInfo;
        const spans = matches.slice(0, MOST_PAINTED).map((m) => ({ from: { path: m.path, offset: m.from }, to: { path: m.path, offset: m.to } }));
        const current = spans[index];
        host.highlight("rte-find", spans.filter((span) => span !== current));
        host.highlight("rte-find-current", current ? [current] : [], 1);
        drawn = true;
      });
      return () => { stop(); clear(); };
    },
  };
}
