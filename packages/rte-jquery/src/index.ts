// $(selector).rteEditor(options) for pages that use jQuery. The work is done by <rte-editor>; this only makes it reachable the jQuery way.
// jQuery is not imported: pass it to `install`, or let `install()` find the global one.
import type { Editor } from "@rathkit/rte-core/dom";
import type { RteEditorElement, RteElementOptions } from "@rathkit/rte-element";

/** What `$(el).rteEditor(options)` takes: the editor's options, the starting HTML, whether it is read-only or disabled, and a label. */
export interface RteJqueryOptions extends RteElementOptions {
  /** The starting HTML. */
  html?: string;
  readOnly?: boolean;
  /** Read-only, and not focusable or in the tab order. */
  disabled?: boolean;
  /** The name screen readers announce for the editing surface. */
  label: string;
}

interface JQueryLike {
  fn: Record<string, unknown>;
  (element: Element): { trigger(name: string, data: unknown[]): void };
}
interface Collection {
  each(fn: (this: HTMLElement) => void): Collection;
  length: number;
  [index: number]: HTMLElement | undefined;
}

const KEY = "rteEditor";
type Host = HTMLElement & { __rte?: RteEditorElement };
/** The editor element inside a host the plugin was called on (or the element itself, if it is an editor). */
const editorOf = (host: HTMLElement | undefined): RteEditorElement | undefined => (host as Host | undefined)?.__rte ?? (host as RteEditorElement | undefined);

/**
 * Adds `.rteEditor()` to jQuery:
 * - `$(el).rteEditor({ label, html, ... })` turns the element into an editor, once;
 * - `$(el).rteEditor("html")` reads the HTML of the first element, `$(el).rteEditor("html", "<p>x</p>")` replaces it;
 * - `$(el).rteEditor("editor")` gives the editor of the first element (a promise, because it is built when the element connects);
 * - `$(el).rteEditor("destroy")` removes it.
 * Changes arrive as `rte:change` events with the HTML as the second argument to the handler.
 */
export function install($: JQueryLike = (globalThis as unknown as { jQuery: JQueryLike }).jQuery): void {
  $.fn[KEY] = function (this: Collection, arg?: string | RteJqueryOptions, value?: string): unknown {
    if (typeof arg === "string") {
      const first = editorOf(this[0]);
      switch (arg) {
        case "html":
          if (value === undefined) return first?.value;
          this.each(function () { const el = editorOf(this); if (el) el.value = value; });
          return this;
        case "editor":
          return first?.whenReady() as Promise<Editor> | undefined;
        case "destroy":
          this.each(function () { (this as Host).__rte?.remove(); delete (this as Host).__rte; });
          return this;
        default:
          throw new Error(`rteEditor: unknown method "${arg}"`);
      }
    }
    const options = arg as RteJqueryOptions;
    return this.each(function () {
      const host = this as Host;
      if (host.__rte) return;
      const { html, readOnly, disabled, label, ...rest } = options;
      const el = document.createElement("rte-editor") as RteEditorElement;
      el.setAttribute("label", label);
      if (html !== undefined) el.setAttribute("value", html);
      if (readOnly) el.setAttribute("readonly", "");
      if (disabled) el.setAttribute("disabled", "");
      el.options = rest;
      // Each event of the element comes out as `rte:` plus its name. Through the jQuery that was installed into (not a global one), so
      // handlers get the payload as their second argument: the html for `change`, the selection for `selection`, the editor otherwise.
      for (const name of ["change", "ready", "focus", "blur", "selection"] as const) {
        el.addEventListener(`rte-${name}`, (event) => {
          const detail = (event as CustomEvent<Record<string, unknown>>).detail;
          const payload = name === "change" ? detail.html : name === "selection" ? detail.selection : (host.__rte?.editor ?? detail.editor);
          if (typeof $ === "function") $(host).trigger(`rte:${name}`, [payload]);
          else host.dispatchEvent(new CustomEvent(`rte:${name}`, { bubbles: true, detail }));
        });
      }
      host.__rte = el;
      host.appendChild(el);
    });
  };
}
