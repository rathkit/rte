// Stand-ins for the page and for a surface, so a compatibility package's table can be tried without a browser. Other packages' tests import this
// file; it has no tests of its own. (The browser checks run the real elements.)
import type { Surface, OurEvent } from "./index.ts";

export class FakeEl {
  attrs = new Map<string, string>();
  childNodes: FakeEl[] = [];
  listeners = new Map<string, Set<(e: unknown) => void>>();
  value = "";
  options: unknown;
  editor: unknown;
  id = "";
  innerHTML = "";
  parent: FakeEl | undefined;
  tag: string;
  constructor(tag = "div") { this.tag = tag; }
  get children(): FakeEl[] { return this.childNodes; }
  setAttribute(k: string, v: string) { this.attrs.set(k, v); }
  toggleAttribute(k: string, on: boolean) { if (on) this.attrs.set(k, ""); else this.attrs.delete(k); }
  appendChild(c: FakeEl) { this.childNodes.push(c); c.parent = this; return c; }
  removeChild(c: FakeEl) { this.childNodes = this.childNodes.filter((n) => n !== c); return c; }
  remove() { this.parent?.removeChild(this); }
  querySelector() { return null; }
  addEventListener(k: string, f: (e: unknown) => void) { (this.listeners.get(k) ?? this.listeners.set(k, new Set()).get(k)!).add(f); }
  removeEventListener(k: string, f: (e: unknown) => void) { this.listeners.get(k)?.delete(f); }
  fire(name: string, detail: unknown) { for (const f of [...(this.listeners.get(name) ?? [])]) f({ detail }); }
  whenReady() { return Promise.resolve(this.editor); }
}

/** The text of some simple HTML, for the fakes. */
function stripTags(html: string): string {
  let text = html;
  for (let before = ""; before !== text; ) { before = text; text = text.replace(/<[^<>]*>/g, ""); }
  return text.replace(/<|>/g, "");
}

/** Installs the globals the engine reads; `defined` lists the custom elements the page has defined. */
export function fakePage(defined: string[] = []): void {
  const g = globalThis as Record<string, unknown>;
  g.document = { createElement: (tag: string) => new FakeEl(tag) };
  g.customElements = { get: (name: string) => (defined.includes(name) ? {} : undefined) };
}

/** A surface that records what was asked of it. */
export function fakeSurface(start = ""): Surface & { calls: unknown[][]; htmlValue: string; handlers: Map<string, (detail: unknown) => void> } {
  const state = { calls: [] as unknown[][], htmlValue: start, handlers: new Map<string, (detail: unknown) => void>() };
  const note = (...a: unknown[]) => { state.calls.push(a); };
  const surface = {
    element: new FakeEl("rte-editor"),
    editor: undefined,
    whenReady: () => Promise.resolve(undefined as never),
    html: () => state.htmlValue,
    setHtml: (h: string) => { state.htmlValue = h; note("setHtml", h); },
    text: () => stripTags(state.htmlValue),
    focus: () => note("focus"),
    blur: () => note("blur"),
    setReadOnly: (v: boolean) => note("setReadOnly", v),
    setDisabled: (v: boolean) => note("setDisabled", v),
    run: (c: string, a?: unknown) => { note("run", c, a); return true; },
    state: (c: string) => { note("state", c); return { enabled: true, active: true, value: "x" }; },
    listen: (e: OurEvent, fn: (d: unknown) => void) => { state.handlers.set(e, fn); return () => state.handlers.delete(e); },
    options: {},
    plan: { label: "", html: "", readOnly: false, disabled: false, ui: {}, on: {}, options: {}, findings: [] },
    destroy: () => note("destroy"),
    get calls() { return state.calls; },
    get htmlValue() { return state.htmlValue; },
    set htmlValue(v: string) { state.htmlValue = v; },
    get handlers() { return state.handlers; },
  };
  return surface as never;
}
