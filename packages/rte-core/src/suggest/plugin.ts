// A list of suggestions at the caret, for mentions and the like: type the trigger, then words; choose with the arrows and Enter,
// Tab or a click. The plugin knows nothing about what is suggested: `search` finds it and `insert` says what goes in the text.
import type { Plugin, ViewHost } from "../plugin.ts";
import { put, queryAt, type Query } from "./query.ts";

/** One suggestion. `detail` is shown beside the label; `href`, when the editor allows the address, makes what is put in a link. */
export interface Suggestion {
  readonly label: string;
  readonly detail?: string;
  readonly href?: string;
}

/** What the suggestions plugin takes: the character that starts a query, a label for assistive technology, the search, and what an item inserts. */
export interface SuggestOptions<T extends Suggestion = Suggestion> {
  /** What starts a query, at the start of a word: "@", "#", "/". */
  readonly trigger: string;
  /** Names the list for assistive technology. */
  readonly label: string;
  /** Finds what matches. It may take time: `signal` is aborted when the answer is no longer wanted. */
  readonly search: (query: string, signal: AbortSignal) => readonly T[] | Promise<readonly T[]>;
  /** What a choice puts in the text. Default: the trigger and the label, linked to `href` when there is one. */
  readonly insert?: (item: T) => { readonly text: string; readonly href?: string };
  /** The most suggestions shown. Default 8. */
  readonly limit?: number;
  /** The most characters of a query. Default 30. */
  readonly longest?: number;
  /** What is announced when the list changes. Default: "3 suggestions". */
  readonly announce?: (count: number) => string;
}

const STYLE = `:where([data-rte-suggest]) { position: fixed; z-index: 2147483000; box-sizing: border-box; margin: 0; padding: 4px; min-width: 12em; max-width: min(24em, 100vw); max-height: 16em; overflow: auto; background: Canvas; color: CanvasText; border: 1px solid GrayText; border-radius: 6px; box-shadow: 0 6px 20px rgb(0 0 0 / 0.18); font: inherit; list-style: none; }
:where([data-rte-suggest] [role="option"]) { display: flex; gap: 1em; justify-content: space-between; padding: 4px 8px; border-radius: 4px; cursor: pointer; }
:where([data-rte-suggest] [aria-selected="true"]) { background: Highlight; color: HighlightText; }
:where([data-rte-suggest] small) { opacity: 0.75; }`;

const styled = new WeakSet<Document | ShadowRoot>();
let made = 0;

/** Gives a document or shadow root the default look, once. A constructed sheet needs no allowance in a content security policy. */
function style(root: Document | ShadowRoot): void {
  if (styled.has(root) || !("adoptedStyleSheets" in root)) return;
  styled.add(root);
  const sheet = new (((root as Document).defaultView ?? (root as ShadowRoot).ownerDocument.defaultView) as Window & typeof globalThis).CSSStyleSheet();
  sheet.replaceSync(STYLE);
  root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
}

function view<T extends Suggestion>(host: ViewHost, options: SuggestOptions<T>): () => void {
  const element = host.element as HTMLElement;
  const page = element.ownerDocument;
  const window_ = page.defaultView as Window & typeof globalThis;
  const { engine, ops } = host;
  const limit = options.limit ?? 8;
  const id = `rte-suggest-${++made}`;

  let list: HTMLElement | undefined;
  const status = page.createElement("div");
  status.setAttribute("role", "status");
  status.style.cssText = "position:fixed;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;";
  let found: Query | undefined;
  let items: readonly T[] = [];
  let chosen = 0;
  let asking: AbortController | undefined;
  /** The word that was closed with Escape: the list stays away while the caret is in it. */
  let dismissed = "";
  const key = (q: Query): string => `${q.path.join(".")}:${q.from}`;

  // A screen reader says what changes in a region it already knows, so the region goes on the page ahead of anything to say: now if
  // the editor is there, else when the list first opens.
  const container = (): HTMLElement => element.closest("dialog") ?? page.body;
  if (element.isConnected) container().append(status);
  const say = (words: string): void => {
    if (status.parentNode === container()) { status.textContent = words; return; }
    container().append(status);
    window_.requestAnimationFrame(() => { if (list) status.textContent = words; });
  };

  const hide = (): void => {
    if (!list) return;
    list.remove();
    list = undefined;
    items = [];
    for (const name of ["aria-controls", "aria-activedescendant", "aria-haspopup", "aria-autocomplete"]) element.removeAttribute(name);
    host.quiet();
    status.textContent = "";
  };
  const close = (): void => {
    asking?.abort();
    asking = undefined;
    found = undefined;
    hide();
  };

  const place = (): void => {
    if (!list || !found) return;
    const at = host.domFromPos({ path: found.path, offset: found.from });
    const to = host.domFromPos({ path: found.path, offset: found.to });
    if (!at || !to) return;
    const range = page.createRange();
    range.setStart(at.node as Node, at.offset);
    range.setEnd(to.node as Node, to.offset);
    const box = range.getBoundingClientRect();
    const height = list.offsetHeight;
    const below = box.bottom + 4;
    const top = below + height > window_.innerHeight && box.top - height - 4 >= 0 ? box.top - height - 4 : below;
    const left = Math.max(4, Math.min(box.left, window_.innerWidth - list.offsetWidth - 4));
    list.style.top = `${Math.round(top)}px`;
    list.style.left = `${Math.round(left)}px`;
  };

  const mark = (): void => {
    if (!list) return;
    [...list.children].forEach((option, i) => option.setAttribute("aria-selected", String(i === chosen)));
    const current = list.children[chosen] as HTMLElement | undefined;
    if (!current) return;
    element.setAttribute("aria-activedescendant", current.id);
    host.quiet();
    current.scrollIntoView({ block: "nearest" });
  };

  const show = (results: readonly T[]): void => {
    items = results.slice(0, limit);
    if (items.length === 0) { hide(); return; }
    if (!list) {
      list = page.createElement("ul");
      list.id = id;
      list.setAttribute("role", "listbox");
      list.setAttribute("aria-label", options.label);
      list.setAttribute("data-rte-suggest", "");
      // Pressing in the list must not take the focus, or the caret, from the writing area.
      list.addEventListener("mousedown", (e) => e.preventDefault());
      list.addEventListener("click", (e) => {
        const option = (e.target as Element).closest('[role="option"]');
        if (option && list) pick([...list.children].indexOf(option));
      });
      // Where the editor is now (it may have been made before it was put on the page). Inside a modal dialog, anything outside the
      // dialog cannot be used or heard.
      container().append(list);
      style(list.getRootNode() as Document | ShadowRoot);
      element.setAttribute("aria-controls", id);
      element.setAttribute("aria-haspopup", "listbox");
      element.setAttribute("aria-autocomplete", "list");
    }
    list.replaceChildren(...items.map((item, i) => {
      const option = page.createElement("li");
      option.id = `${id}-${i}`;
      option.setAttribute("role", "option");
      option.append(item.label);
      if (item.detail) {
        const detail = page.createElement("small");
        detail.textContent = item.detail;
        option.append(detail);
      }
      return option;
    }));
    chosen = 0;
    mark();
    place();
    say(options.announce?.(items.length) ?? `${items.length} suggestion${items.length === 1 ? "" : "s"}`);
  };

  const pick = (index: number): void => {
    const item = items[index];
    const at = found;
    if (!item || !at) return;
    const what = options.insert?.(item) ?? { text: `${options.trigger}${item.label}`, href: item.href };
    close();
    engine.apply("suggest", (doc) => put(ops, doc, at, what));
  };

  const update = (): void => {
    const { focused, readOnly, doc, selection } = engine.snapshot;
    const next = focused && !readOnly ? queryAt(ops, doc, selection, options.trigger, options.longest ?? 30) : undefined;
    if (!next) {
      // Moving away from a dismissed word forgets it.
      if (focused) dismissed = "";
      close();
      return;
    }
    if (key(next) === dismissed) return;
    dismissed = "";
    if (found && key(found) === key(next) && found.query === next.query) { found = next; place(); return; }
    found = next;
    asking?.abort();
    const request = new window_.AbortController();
    asking = request;
    // What is on show answered an earlier query: it may not be picked for this one.
    items = [];
    const answer = (results: readonly T[]): void => { if (asking === request && !request.signal.aborted) show(results); };
    const failed = (error: unknown): void => {
      if (request.signal.aborted) return;
      engine.report({ code: "plugin-failed", message: `The search for "${options.label}" failed.`, error });
      hide();
    };
    try {
      const results = options.search(next.query, request.signal);
      if (Array.isArray(results)) answer(results);
      else {
        hide();
        (results as Promise<readonly T[]>).then(answer, failed);
      }
    } catch (error) { failed(error); }
  };

  const take = (event: Event): void => {
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  const onKey = (event: KeyboardEvent): void => {
    if (!list || items.length === 0 || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      take(event);
      chosen = (chosen + (event.key === "ArrowDown" ? 1 : items.length - 1)) % items.length;
      mark();
    } else if (event.key === "Enter" || event.key === "Tab") {
      take(event);
      pick(chosen);
    } else if (event.key === "Escape") {
      take(event);
      dismissed = found ? key(found) : "";
      close();
    }
  };
  // A phone keyboard may send Enter only as this.
  const onInput = (event: InputEvent): void => {
    if (!list || items.length === 0 || (event.inputType !== "insertParagraph" && event.inputType !== "insertLineBreak")) return;
    take(event);
    pick(chosen);
  };
  // Ahead of the editor's own listeners on the same element.
  element.addEventListener("keydown", onKey, true);
  element.addEventListener("beforeinput", onInput, true);
  window_.addEventListener("scroll", place, true);
  window_.addEventListener("resize", place);
  const stop = host.onChange(update);

  return () => {
    stop();
    close();
    status.remove();
    element.removeEventListener("keydown", onKey, true);
    element.removeEventListener("beforeinput", onInput, true);
    window_.removeEventListener("scroll", place, true);
    window_.removeEventListener("resize", place);
  };
}

/** The plugin. Add one for each trigger. */
export function suggest<T extends Suggestion = Suggestion>(options: SuggestOptions<T>): Plugin {
  return {
    id: `rathkit.suggest.${options.trigger.codePointAt(0)}`,
    api: "1",
    setup() {},
    view: (host) => view(host, options),
  };
}
