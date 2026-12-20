// The part every compatibility package shares. A compatibility package holds one table: each setting, method and event of another editor,
// and what it comes to here. This turns that table into an editor: it reads a settings object into a plan, builds the editor from the plan,
// and puts the other editor's methods and events on top of ours, until the page has moved to ours fully.
// Nothing here names another product; the packages that do are the `rte-compat-*` ones.
import type { Editor } from "@rathkit/rte-core/dom";
import type { RteEditorElement } from "@rathkit/rte-element";

/** How a setting, method or event of the other editor is handled: `mapped` (same behavior), `approximated` (close, the note says how), `ignored` (accepted, has no effect here) or `refused` (not supported: a warning, or an error in strict mode). */
export type Fit = "mapped" | "approximated" | "ignored" | "refused";

/** One line of a coverage table. */
export interface Row {
  readonly name: string;
  readonly fit: Fit;
  /** In our own words: what happens, or why nothing does. */
  readonly note: string;
}

/** What one setting came to when a plan was made: the row, and whether it was given. */
export interface Finding extends Row {
  readonly kind: "option" | "method" | "event";
}

/** Everything a settings object comes to, before an editor is built. */
export interface Plan {
  /** The name screen readers announce for the writing area. */
  label: string;
  /** The starting HTML. */
  html: string;
  readOnly: boolean;
  disabled: boolean;
  placeholder?: string;
  maxlength?: number;
  spellcheck?: boolean;
  /** `strict`, `standard` or `loose`: what is kept when HTML is read. */
  content?: "strict" | "standard" | "loose";
  /** Our toolbar layout string, when the settings chose the buttons. `false` for no toolbar. */
  layout?: string | false;
  /** Whether the toolbar sticks to the top of the window while the page scrolls. */
  sticky?: boolean;
  /** The theme of the styled interface. */
  scheme?: "light" | "dark";
  /** Focus the editor once it is built. */
  autofocus?: boolean;
  /** Listeners the settings gave (callbacks in the settings object), by the other editor's event names; registered once the instance exists. */
  on: Record<string, ((...args: any[]) => void)[]>;
  /** More attributes for the styled interface (`<rte-ui>`), such as `selection-toolbar` or `status`. */
  ui: Record<string, string>;
  /** What only code can give the editor (an upload function, more plugins): the `options` property of the element. */
  options: Record<string, unknown>;
  /** What each given setting came to, in the order given. Settings the table does not know are `refused`. */
  findings: Finding[];
}

/** Reads a value into the plan. */
export type Apply = (value: any, plan: Plan, all: Readonly<Record<string, unknown>>) => void;

/** A setting: name, how it is handled, a note, and (when it has an effect) the code that reads its value. */
export type OptionEntry = readonly [name: string, fit: Fit, note: string, apply?: Apply];

/** What a method can reach: the editor behind the element, and the plain operations over it. */
export interface Surface {
  readonly element: RteEditorElement;
  /** The editor, once it is built (`undefined` before). */
  readonly editor: Editor | undefined;
  whenReady(): Promise<Editor>;
  html(): string;
  setHtml(html: string): void;
  text(): string;
  focus(): void;
  blur(): void;
  setReadOnly(value: boolean): void;
  setDisabled(value: boolean): void;
  /** Runs a command by name. `false` when it does not apply or the editor is not ready. */
  run(command: string, argument?: unknown): boolean;
  /** The state of a command: `{ enabled, active, value }`. */
  state(command: string): { enabled: boolean; active: boolean; value: unknown } | undefined;
  /** Listens for one of our events (`ready`, `change`, `focus`, `blur`, `selection`); returns the function that stops it. */
  listen(event: OurEvent, fn: (detail: any) => void): () => void;
  /** The settings the instance was made from. */
  readonly options: Readonly<Record<string, unknown>>;
  /** The plan the instance was built from. */
  readonly plan: Readonly<Plan>;
  /** Takes the editor down and puts the host back as it was found. */
  destroy(): void;
}

/** A method of the other editor, and what it does here. */
export type MethodEntry = readonly [name: string, fit: Fit, note: string, impl?: (this: Instance, surface: Surface, ...args: any[]) => unknown];

/** One of our five events. */
export type OurEvent = "ready" | "change" | "focus" | "blur" | "selection";

/** An event of the other editor: the name, how it is handled, a note, and (when it has an effect) which of ours it follows and what its listeners get. */
export type EventEntry = readonly [name: string, fit: Fit, note: string, ours?: OurEvent | readonly OurEvent[], payload?: (detail: any, surface: Surface, ours: OurEvent) => unknown[]];

/** What a compatibility package says about itself. */
export interface CompatDefinition {
  /** The product's name, as its own documentation spells it. */
  product: string;
  /** The version of the product's documentation the table was written against. */
  version: string;
  /** Where the table's rows were read from, for whoever extends it. */
  source: string;
  options: readonly OptionEntry[];
  methods: readonly MethodEntry[];
  events: readonly EventEntry[];
  /** Setting names that are really one setting nested in another (`a.b`): the table lists them by their dotted path, and a value is looked up the same way. */
  dotted?: boolean;
}

/** The instance a page keeps using: the other editor's methods and events, over ours. */
export interface Instance {
  /** Our editor element, for the day the page stops using the other editor's methods. */
  readonly element: RteEditorElement;
  /** The editor, as a promise (it is built when the element connects). */
  whenReady(): Promise<Editor>;
  /** What the settings came to. */
  readonly plan: Readonly<Plan>;
  /** Registers a listener for an event of the other editor. Returns the function that removes it. */
  on(event: string, listener: (...args: any[]) => void): () => void;
  /** Registers a listener that is removed after its first call. */
  once(event: string, listener: (...args: any[]) => void): () => void;
  /** Removes one listener (or all of an event's, without a listener). */
  off(event: string, listener?: (...args: any[]) => void): void;
  /** Calls a method of the other editor by name, for code that has the name as a string. Throws for a method with no effect here, in strict mode. */
  call(method: string, ...args: unknown[]): unknown;
  /** The surface the methods work on. */
  readonly surface: Surface;
  [method: string]: any;
}

/** Options for making an instance. */
export interface MountOptions {
  /** Throw on a setting, method or event that is `refused` or unknown, instead of reporting it. */
  strict?: boolean;
  /** Called with each finding that is not `mapped`, as the plan is made (default: `console.warn` once for each refused or unknown name). */
  onFinding?: (finding: Finding) => void;
}

/** A compatibility package once defined: its table, and the functions that use it. */
export interface Compat {
  readonly product: string;
  readonly version: string;
  readonly source: string;
  /** The table, for tests and for a report of what is supported. */
  readonly coverage: { readonly options: readonly Row[]; readonly methods: readonly Row[]; readonly events: readonly Row[] };
  /** Reads a settings object into a plan, without building anything. */
  plan(options: Record<string, unknown>, mount?: MountOptions): Plan;
  /** Builds the editor inside `host` and returns the other editor's methods over it. */
  mount(host: HTMLElement, options?: Record<string, unknown>, mount?: MountOptions): Instance;
}

/** Methods the instance has itself, so a table lists them without code. */
const BUILT_IN: ReadonlySet<string> = new Set(["on", "off", "once"]);

const FITS: readonly Fit[] = ["mapped", "approximated", "ignored", "refused"];

const read = (all: Record<string, unknown>, name: string): unknown => all[name];

/** The value at a dotted path (`a.b`) inside a settings object, or at the key `a.b` when the object has it. */
function lookup(all: Record<string, unknown>, name: string): unknown {
  if (name in all) return all[name];
  let at: unknown = all;
  for (const part of name.split(".")) {
    if (at === null || typeof at !== "object" || !(part in (at as object))) return undefined;
    at = (at as Record<string, unknown>)[part];
  }
  return at;
}

/** The dotted names a settings object holds: a nested object is walked only when the table lists settings below it. */
function leaves(all: Record<string, unknown>, known: ReadonlySet<string>, prefix = ""): string[] {
  const out: string[] = [];
  for (const [key, value] of Object.entries(all)) {
    const name = prefix + key;
    const nested = [...known].some((k) => k.startsWith(`${name}.`));
    const plain = value !== null && typeof value === "object" && !Array.isArray(value);
    // A name the table lists is reported itself, and the settings inside it as well when the table lists some.
    if (known.has(name) || !(nested && plain)) out.push(name);
    if (nested && plain) out.push(...leaves(value as Record<string, unknown>, known, `${name}.`));
  }
  return out;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0" };

/** Plain text of some HTML (the editor's own output: tags and character references only). */
function textOf(html: string): string {
  let text = html.replace(/<\/(p|h[1-6]|li|blockquote|pre|div|tr)>/gi, "$&\n").replace(/<br\s*\/?>/gi, "\n");
  for (let before = ""; before !== text; ) { before = text; text = text.replace(/<[^<>]*>/g, ""); }
  text = text.replace(/<|>/g, "");
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, ref: string) => {
    if (ref[0] === "#") { const n = ref[1] === "x" || ref[1] === "X" ? parseInt(ref.slice(2), 16) : parseInt(ref.slice(1), 10); return Number.isFinite(n) && n < 0x110000 ? String.fromCodePoint(n) : m; }
    return ENTITIES[ref.toLowerCase()] ?? m;
  });
}

/** One piece of some HTML: a run of text, or a tag (`close` for an end tag). `start` and `end` are positions in the HTML. */
export type HtmlPiece = { text: string; start: number; end: number } | { tag: string; close: boolean; attrs: string; start: number; end: number };

/** The pieces of some HTML, read in one pass with no patterns that can backtrack: a `<` that does not start a tag is text. */
export function scanHtml(html: string): HtmlPiece[] {
  const out: HtmlPiece[] = [];
  const n = html.length;
  let textFrom = 0;
  let at = 0;
  const flush = (to: number): void => { if (to > textFrom) out.push({ text: html.slice(textFrom, to), start: textFrom, end: to }); };
  for (;;) {
    const lt = html.indexOf("<", at);
    if (lt < 0) break;
    let j = lt + 1;
    const close = html[j] === "/";
    if (close) j++;
    const nameFrom = j;
    while (j < n && /[A-Za-z0-9]/.test(html[j] as string) && (j > nameFrom || /[A-Za-z]/.test(html[j] as string))) j++;
    const gt = j > nameFrom ? html.indexOf(">", j) : -1;
    if (gt < 0) { at = lt + 1; continue; }
    flush(lt);
    out.push({ tag: html.slice(nameFrom, j).toLowerCase(), close, attrs: html.slice(j, gt), start: lt, end: gt + 1 });
    textFrom = at = gt + 1;
  }
  flush(n);
  return out;
}

/** A block found by `blocksOf`: its tag, the text inside the start tag, and the HTML between the start and end tags. */
export interface HtmlBlock { tag: string; attrs: string; inner: string }

const EMPTY_TAGS = new Set(["hr", "img", "br", "input"]);

/** The outermost elements of the given tags, in order, with what is inside each (nesting of the same tag is followed). Text outside them is left out. */
export function blocksOf(html: string, tags: readonly string[]): HtmlBlock[] {
  const want = new Set(tags);
  const pieces = scanHtml(html);
  const out: HtmlBlock[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const piece = pieces[i] as HtmlPiece;
    if (!("tag" in piece) || piece.close || !want.has(piece.tag)) continue;
    if (EMPTY_TAGS.has(piece.tag)) { out.push({ tag: piece.tag, attrs: piece.attrs, inner: "" }); continue; }
    let depth = 1;
    let k = i + 1;
    for (; k < pieces.length; k++) {
      const next = pieces[k] as HtmlPiece;
      if (!("tag" in next) || next.tag !== piece.tag) continue;
      depth += next.close ? -1 : 1;
      if (depth === 0) break;
    }
    const closing = pieces[k];
    out.push({ tag: piece.tag, attrs: piece.attrs, inner: html.slice(piece.end, closing ? closing.start : html.length) });
    i = closing ? k : pieces.length;
  }
  return out;
}

/** The value of an attribute written as name="value" inside the text of a start tag. */
export function attrOf(attrs: string, name: string): string | undefined {
  const all = ` ${attrs}`;
  const at = all.toLowerCase().indexOf(` ${name}="`);
  if (at < 0) return undefined;
  const from = at + name.length + 3;
  const to = all.indexOf('"', from);
  return to < 0 ? undefined : all.slice(from, to);
}

/** The text of some HTML with its tags left out and its character references read. */
export function textFromHtml(html: string): string {
  return unescapeHtml(scanHtml(html).map((p) => ("text" in p ? p.text : "")).join(""));
}

/** Reads the character references for the characters that mean something in HTML (and the quote). */
export function unescapeHtml(text: string): string {
  return text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
}

/** The HTML of a text: each line a paragraph, with the characters that mean something in HTML written as text. */
export function htmlFromText(text: string): string {
  const escape = (line: string): string => line.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return text.replace(/\n$/, "").split("\n").map((line) => `<p>${escape(line)}</p>`).join("");
}

/**
 * A toolbar layout string from the names the other editor uses for its buttons. `names` is a list, or a list of lists for groups; `map` says
 * which of our item ids each name is (one, several, or none for a button we have no item for). Names not in `map` are left out; the result
 * says which, so a caller can report them.
 */
export function layoutFrom(names: readonly (string | readonly string[])[], map: Readonly<Record<string, string | readonly string[] | null>>): { layout: string; left: string[] } {
  const left: string[] = [];
  const one = (name: string): string[] => {
    const to = map[name];
    if (to === undefined || to === null) { left.push(name); return []; }
    return typeof to === "string" ? [to] : [...to];
  };
  const groups = names.map((entry) => (typeof entry === "string" ? [entry] : [...entry]).flatMap(one).join(" ")).filter(Boolean);
  return { layout: groups.join(" | "), left };
}

function validate(entries: readonly (readonly [string, Fit, string, ...unknown[]])[], kind: string): void {
  const seen = new Set<string>();
  for (const [name, fit, note, run] of entries) {
    if (!FITS.includes(fit)) throw new Error(`${kind} ${name}: "${fit}" is not a fit`);
    if (!note.trim()) throw new Error(`${kind} ${name}: no note`);
    if (seen.has(name)) throw new Error(`${kind} ${name}: listed twice`);
    seen.add(name);
    if ((fit === "mapped" || fit === "approximated") && typeof run !== "function" && kind !== "event" && !(kind === "method" && BUILT_IN.has(name))) throw new Error(`${kind} ${name}: ${fit} but nothing does it`);
  }
}

/** Defines a compatibility package from its table. */
export function defineCompat(def: CompatDefinition): Compat {
  validate(def.options, "option");
  validate(def.methods, "method");
  validate(def.events, "event");
  const optionRows = new Map(def.options.map((e) => [e[0], e] as const));
  const methodRows = new Map(def.methods.map((e) => [e[0], e] as const));
  const eventRows = new Map(def.events.map((e) => [e[0], e] as const));
  const row = ([name, fit, note]: readonly [string, Fit, string, ...unknown[]]): Row => ({ name, fit, note });
  const known = new Set(optionRows.keys());

  const report = (finding: Finding, mount: MountOptions): void => {
    if (mount.strict && (finding.fit === "refused")) throw new Error(`${def.product}: ${finding.kind} "${finding.name}" is not supported: ${finding.note}`);
    if (finding.fit === "mapped") return;
    if (mount.onFinding) mount.onFinding(finding);
    else if (finding.fit === "refused") console.warn(`${def.product}: ${finding.kind} "${finding.name}" is not supported: ${finding.note}`);
  };

  function plan(options: Record<string, unknown> = {}, mount: MountOptions = {}): Plan {
    const out: Plan = { label: "", html: "", readOnly: false, disabled: false, ui: {}, on: {}, options: {}, findings: [] };
    const names = def.dotted ? leaves(options, known) : Object.keys(options);
    for (const name of names) {
      const entry = optionRows.get(name);
      if (!entry) {
        const finding: Finding = { kind: "option", name, fit: "refused", note: `not a setting of ${def.product} ${def.version}` };
        out.findings.push(finding);
        report(finding, mount);
        continue;
      }
      const finding: Finding = { kind: "option", ...row(entry) };
      out.findings.push(finding);
      const value = def.dotted ? lookup(options, name) : read(options, name);
      entry[3]?.(value, out, options);
      report(finding, mount);
    }
    return out;
  }

  function mount(host: HTMLElement, options: Record<string, unknown> = {}, mountOptions: MountOptions = {}): Instance {
    const made = plan(options, mountOptions);
    const html = made.html !== "" ? made.html : host.innerHTML.trim() !== "" && host.children.length > 0 ? host.innerHTML : made.html;
    const element = document.createElement("rte-editor") as RteEditorElement;
    element.setAttribute("label", made.label || def.product);
    if (html) element.setAttribute("value", html);
    if (made.readOnly) element.setAttribute("readonly", "");
    if (made.disabled) element.setAttribute("disabled", "");
    if (made.placeholder) element.setAttribute("placeholder", made.placeholder);
    if (made.maxlength !== undefined) element.setAttribute("maxlength", String(made.maxlength));
    if (made.spellcheck !== undefined) element.setAttribute("spellcheck", String(made.spellcheck));
    if (made.content) element.setAttribute("content", made.content);
    element.options = made.options;
    const previous = [...host.childNodes];
    for (const node of previous) host.removeChild(node);
    // The styled interface wraps the editor when it has been defined by the page; otherwise the plain toolbar goes above it.
    let outer: HTMLElement = element;
    if (made.layout !== false) {
      if (customElements.get("rte-ui")) {
        outer = document.createElement("rte-ui");
        if (made.layout) outer.setAttribute("layout", made.layout);
        if (made.sticky) outer.setAttribute("sticky", "");
        if (made.scheme) outer.setAttribute("scheme", made.scheme);
        for (const [name, value] of Object.entries(made.ui)) outer.setAttribute(name, value);
        outer.appendChild(element);
        host.appendChild(outer);
      } else {
        const id = `rte-compat-${Math.random().toString(36).slice(2, 8)}`;
        element.id = id;
        const bar = document.createElement("rte-toolbar");
        bar.setAttribute("for", id);
        bar.setAttribute("label", "Formatting");
        if (made.layout) bar.setAttribute("layout", made.layout);
        host.appendChild(bar);
        host.appendChild(element);
      }
    } else host.appendChild(element);

    const listeners = new Map<string, Set<(...args: any[]) => void>>();
    const stops: (() => void)[] = [];
    const surface: Surface = {
      element,
      get editor() { return element.editor as Editor | undefined; },
      whenReady: () => element.whenReady() as Promise<Editor>,
      html: () => String(element.value ?? ""),
      setHtml: (value) => { element.value = value; },
      text: () => textOf(String(element.value ?? "")),
      focus: () => { (element.editor as Editor | undefined)?.focus(); },
      blur: () => { (element.querySelector("[contenteditable]") as HTMLElement | null)?.blur(); (element.shadowRoot?.querySelector("[contenteditable]") as HTMLElement | null)?.blur(); },
      setReadOnly: (value) => { element.toggleAttribute("readonly", value); },
      setDisabled: (value) => { element.toggleAttribute("disabled", value); },
      run: (command, argument) => (element.editor as Editor | undefined)?.commands.run(command, argument as never) ?? false,
      state: (command) => (element.editor as Editor | undefined)?.commands.state(command) as ReturnType<Surface["state"]>,
      listen: (event, fn) => {
        const handler = (e: Event): void => fn((e as CustomEvent).detail);
        element.addEventListener(`rte-${event}`, handler);
        return () => element.removeEventListener(`rte-${event}`, handler);
      },
      options,
      plan: made,
      destroy: () => {
        for (const stop of stops) stop();
        stops.length = 0;
        listeners.clear();
        outer.remove();
        for (const node of previous) host.appendChild(node);
      },
    };

    // Each event of the other editor follows one of ours, through the table.
    const subscribed = new Map<OurEvent, () => void>();
    const dispatch = (name: string, args: unknown[]): void => { for (const fn of [...(listeners.get(name) ?? [])]) fn(...args); };
    const subscribe = (ours: OurEvent): void => {
      if (subscribed.has(ours)) return;
      subscribed.set(ours, surface.listen(ours, (detail) => {
        for (const [name, entry] of eventRows) {
          const follows = entry[3];
          if (follows !== ours && !(Array.isArray(follows) && follows.includes(ours))) continue;
          dispatch(name, entry[4] ? entry[4](detail, surface, ours) : [detail]);
        }
      }));
    };

    const instance: Instance = {
      element,
      whenReady: surface.whenReady,
      plan: made,
      surface,
      on(event, listener) {
        const entry = eventRows.get(event);
        if (!entry) {
          const finding: Finding = { kind: "event", name: event, fit: "refused", note: `not an event of ${def.product} ${def.version}` };
          report(finding, mountOptions);
        } else {
          report({ kind: "event", ...row(entry) }, mountOptions);
          for (const ours of entry[3] === undefined ? [] : Array.isArray(entry[3]) ? entry[3] : [entry[3] as OurEvent]) subscribe(ours);
        }
        const set = listeners.get(event) ?? new Set();
        set.add(listener);
        listeners.set(event, set);
        return () => instance.off(event, listener);
      },
      once(event: string, listener: (...args: any[]) => void) {
        const stop = instance.on(event, (...args) => { stop(); listener(...args); });
        return stop;
      },
      off(event, listener) {
        if (!listener) listeners.delete(event);
        else listeners.get(event)?.delete(listener);
      },
      call(method, ...args) {
        const entry = methodRows.get(method);
        if (!entry) {
          report({ kind: "method", name: method, fit: "refused", note: `not a method of ${def.product} ${def.version}` }, mountOptions);
          return undefined;
        }
        report({ kind: "method", ...row(entry) }, mountOptions);
        return entry[3]?.call(instance, surface, ...args);
      },
    };
    for (const [name] of methodRows) {
      // A method of a module (`history.undo`, `a.b.c`) sits on objects named for the module path.
      const path = name.split(".");
      const key = path.pop() as string;
      let holder = instance as Record<string, unknown>;
      for (const part of path) holder = (holder[part] ??= {}) as Record<string, unknown>;
      if (key in holder) continue;
      Object.defineProperty(holder, key, { value: (...args: unknown[]) => instance.call(name, ...args), enumerable: false });
    }
    for (const [name, fns] of Object.entries(made.on)) for (const fn of fns) instance.on(name, fn);
    if (made.autofocus) void element.whenReady().then((editor) => (editor as Editor).focus());
    const destroy = surface.destroy;
    (surface as { destroy: () => void }).destroy = () => { for (const stop of subscribed.values()) stop(); subscribed.clear(); destroy(); };
    return instance;
  }

  return {
    product: def.product,
    version: def.version,
    source: def.source,
    coverage: { options: def.options.map(row), methods: def.methods.map(row), events: def.events.map(row) },
    plan,
    mount,
  };
}

/** The names in a string of words separated by spaces: how a package writes down the documented names it was researched against. */
export function words(list: string): string[] {
  return list.split(/\s+/).filter(Boolean);
}

/** A rule for `classify`: the names it covers (a pattern), how they are handled, and why. */
export type NameRule = readonly [match: RegExp, fit: Fit, note: string];

/**
 * Rows for the documented names that no explicit row covers, by the first rule whose pattern matches. The last rule should match everything, so no
 * documented name is left without a row. The rows have no code behind them, so their fit is `ignored` or `refused`.
 */
export function classify(names: readonly string[], taken: readonly string[], rules: readonly NameRule[]): [string, Fit, string][] {
  const done = new Set(taken);
  const out: [string, Fit, string][] = [];
  for (const name of names) {
    if (done.has(name)) continue;
    const rule = rules.find(([match]) => match.test(name));
    if (!rule) throw new Error(`no rule covers "${name}"`);
    if (rule[1] === "mapped" || rule[1] === "approximated") throw new Error(`a rule cannot map "${name}": give it a row with code`);
    out.push([name, rule[1], rule[2]]);
  }
  return out;
}
