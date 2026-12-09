// @rathkit/rte-core/upgrade: turns a `textarea`, or an element that holds HTML, into the standard editor, and can turn it back. A
// textarea stays in its form, out of sight, holding the document as HTML, so its name, value, validation and reset go on working.
import type { Editor } from "../dom/view.ts";
import { createEditor, type StandardOptions } from "../standard/index.ts";

/** The standard editor's options, without the two the upgraded element answers. */
export type UpgradeOptions = Omit<StandardOptions, "element" | "html">;

/** What `upgrade` made: the editor, its writing area, and the way back. */
export interface Upgraded {
  readonly editor: Editor;
  /** The writing area: a new element before a textarea, or the upgraded element itself. */
  readonly element: HTMLElement;
  /** Writes the document into the textarea now. Only needed to read it in the same turn as an `editor.setHtml`. */
  sync(): void;
  /** Takes the editor away. `revert` puts the starting content back; otherwise the element keeps the document as it is now. */
  destroy(options?: { readonly revert?: boolean }): void;
}

const upgraded = new WeakMap<Element, Upgraded>();
let labels = 0;

/** Upgrades `target`. Asked twice about the same element, answers with what it made the first time. */
export function upgrade(target: HTMLElement, options: UpgradeOptions = {}): Upgraded {
  const existing = upgraded.get(target);
  if (existing) return existing;
  const handle = target instanceof HTMLTextAreaElement ? overTextarea(target, options) : inPlace(target, options);
  upgraded.set(target, handle);
  return handle;
}

/** The element's attributes as they are, put back by the function returned. */
function remember(element: Element): () => void {
  const before = [...element.attributes].map((a) => [a.name, a.value] as const);
  return () => {
    for (const { name } of [...element.attributes]) if (!before.some(([kept]) => kept === name)) element.removeAttribute(name);
    for (const [name, value] of before) if (element.getAttribute(name) !== value) element.setAttribute(name, value);
  };
}

function inPlace(target: HTMLElement, options: UpgradeOptions): Upgraded {
  const original = target.innerHTML;
  const restore = remember(target);
  const editor = createEditor({ ...options, element: target, html: original });
  let gone = false;
  return {
    editor,
    element: target,
    sync() {},
    destroy({ revert = false } = {}) {
      if (gone) return;
      gone = true;
      const html = revert ? original : editor.getHtml();
      editor.destroy();
      upgraded.delete(target);
      restore();
      target.innerHTML = html;
    },
  };
}

function overTextarea(field: HTMLTextAreaElement, options: UpgradeOptions): Upgraded {
  if (!field.parentNode) throw new Error("upgrade: the textarea has to be inside an element, where the writing area can go before it.");
  const page = field.ownerDocument;
  const original = field.value;
  const restore = remember(field);
  const height = field.offsetHeight;
  const surface = page.createElement("div");
  surface.setAttribute("data-rte-upgraded", "");
  if (height > 0) surface.style.minHeight = `${height}px`;
  for (const name of ["aria-label", "aria-labelledby", "aria-describedby", "title", "dir", "lang"]) {
    const value = field.getAttribute(name);
    if (value !== null) surface.setAttribute(name, value);
  }
  const named = [...field.labels];
  if (named.length > 0 && !surface.hasAttribute("aria-labelledby")) {
    surface.setAttribute("aria-labelledby", named.map((label) => (label.id ||= `rte-label-${++labels}`)).join(" "));
  }
  field.before(surface);

  const editor = createEditor({
    ...(field.maxLength >= 0 ? { maxLength: field.maxLength } : {}),
    ...(field.placeholder ? { placeholder: field.placeholder } : {}),
    ...(field.hasAttribute("spellcheck") ? { spellcheck: field.spellcheck } : {}),
    ...(field.autofocus ? { autofocus: true } : {}),
    ...options,
    element: surface,
    html: original,
  });

  // The textarea's own value, past the accessor put on the element below.
  const native = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value") as Required<Pick<PropertyDescriptor, "get" | "set">>;
  const read = (): string => native.get.call(field) as string;
  const html = (): string => (surface.hasAttribute("data-rte-empty") ? "" : editor.getHtml());
  // What the editor holds as last written to the field: the field is only rewritten when the document has changed since, so a
  // value nobody edited is submitted exactly as it arrived.
  let written = html();
  const sync = (): void => {
    const now = html();
    if (now === written) return;
    written = now;
    native.set.call(field, now);
  };
  const put = (value: string): void => {
    editor.setHtml(value);
    written = html();
    native.set.call(field, written === "" ? "" : value);
    check();
  };
  /** Takes the invalid mark away once the field is happy again. */
  const check = (): void => { if (surface.hasAttribute("aria-invalid") && field.validity.valid) surface.removeAttribute("aria-invalid"); };
  if (written === "" && original !== "") native.set.call(field, "");
  Object.defineProperty(field, "value", { configurable: true, get: () => { sync(); return read(); }, set: (value: unknown) => put(value === null ? "" : String(value)) });

  const access = (): void => {
    editor.setDisabled(options.disabled === true || field.matches(":disabled"));
    editor.setReadOnly(options.readOnly === true || field.readOnly);
    if (field.required) surface.setAttribute("aria-required", "true"); else surface.removeAttribute("aria-required");
    if (field.hasAttribute("placeholder")) editor.setPlaceholder(field.placeholder);
  };
  access();

  field.setAttribute("aria-hidden", "true");
  field.setAttribute("tabindex", "-1");
  // Still laid out, so the browser can point its validation message at it.
  Object.assign(field.style, { position: "absolute", opacity: "0", pointerEvents: "none", width: "1px", height: "1px", minWidth: "0", minHeight: "0", margin: "0", padding: "0", border: "0", resize: "none", overflow: "hidden", boxSizing: "border-box" });

  const abort = new AbortController();
  const listen = (to: EventTarget, kind: string, handler: (event: Event) => void, capture = false): void => to.addEventListener(kind, handler, { capture, signal: abort.signal });
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const later = (run: () => void): void => { const id = setTimeout(() => { timers.delete(id); run(); }); timers.add(id); };

  let atFocus = "";
  listen(surface, "focusin", () => { atFocus = read(); });
  listen(surface, "focusout", () => { sync(); if (read() !== atFocus) { atFocus = read(); field.dispatchEvent(new Event("change", { bubbles: true })); } });
  const stopChange = editor.on("change", () => {
    sync();
    check();
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
  // A document set with `editor.setHtml` is not a change event; it reaches the field here.
  const stopSubscribe = editor.subscribe(() => { sync(); check(); });
  // Submit and reset are asked for at the root, so a form given later, or by the `form` attribute, is still heard.
  // For a field not yet on the page, the document it is going to.
  const root = field.isConnected ? field.getRootNode() : page;
  listen(root, "submit", (e) => { if (e.target === field.form) sync(); }, true);
  // The browser puts the starting value back after the event, so it is read a turn later.
  // What is waiting to be written goes in first, so that it does not land on top of the value the reset puts back.
  listen(root, "reset", (e) => {
    if (e.target !== field.form) return;
    sync();
    later(() => { if (!e.defaultPrevented) put(read()); });
  }, true);
  // The browser focuses an invalid field to show its message; the writing area is where the person needs to be.
  listen(field, "invalid", () => { surface.setAttribute("aria-invalid", "true"); later(() => editor.focus()); });
  listen(field, "focus", () => later(() => editor.focus()));
  for (const label of named) {
    // A label around the field is also around the writing area: its own click action would take the focus to the textarea.
    listen(label, "click", (e) => { e.preventDefault(); if (!surface.contains(e.target as Node)) editor.focus(); });
  }
  const watcher = new MutationObserver(access);
  watcher.observe(field, { attributes: true, attributeFilter: ["disabled", "readonly", "required", "placeholder"] });
  for (let up = field.parentElement?.closest("fieldset"); up; up = up.parentElement?.closest("fieldset")) watcher.observe(up, { attributes: true, attributeFilter: ["disabled"] });

  let gone = false;
  return {
    editor,
    element: surface,
    sync,
    destroy({ revert = false } = {}) {
      if (gone) return;
      gone = true;
      sync();
      const value = revert ? original : read();
      abort.abort();
      for (const id of timers) clearTimeout(id);
      watcher.disconnect();
      stopChange();
      stopSubscribe();
      editor.destroy();
      surface.remove();
      upgraded.delete(field);
      delete (field as { value?: string }).value;
      restore();
      field.value = value;
    },
  };
}
