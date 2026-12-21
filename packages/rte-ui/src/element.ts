// <rte-ui>: the styled interface as a custom element. It wraps an <rte-editor> (from @rathkit/rte-element) and gives it the toolbar, find bar,
// status line, dialogs and, when asked for, the selection toolbar and context menu: the same interface `createUi` builds, by attributes.
//
//   <rte-ui theme="light" selection-toolbar context-menu>
//     <rte-editor label="Notes"></rte-editor>
//   </rte-ui>
//
// It draws inside the <rte-editor>, so the editor's form value, events and properties are unchanged. Load `base.css` and a theme's CSS.
import { createStandardUi } from "./standard.ts";
import type { StyleProvider, Ui, UiEditor, UiToolbarConfig } from "./types.ts";

/** The part of <rte-editor> this needs: the editor once it exists. */
type Host = HTMLElement & { readonly editor?: unknown };

const STYLE_ATTRIBUTES = ["theme", "scheme", "density"] as const;

// On a server there is no HTMLElement, so the class then extends a plain class: importing this module works there, and `define` does nothing.
const ElementBase = (globalThis.HTMLElement ?? class {}) as typeof HTMLElement;

/** The `<rte-ui>` element: the styled interface round an `<rte-editor>`. */
export class RteUiElement extends ElementBase {
  // Written out, not spread from STYLE_ATTRIBUTES: a static field with a spread is code a bundler must keep, which kept the whole interface.
  static observedAttributes = ["theme", "scheme", "density", "selection-toolbar", "context-menu", "status", "layout", "sticky", "overflow", "fullscreen"];

  private current: Ui | undefined;
  private extra: StyleProvider = {};
  private bar: UiToolbarConfig = {};

  /** What attributes cannot say about the toolbar (see `UiToolbarConfig`); what it gives wins over `layout`, `sticky` and `overflow`. */
  get toolbarConfig(): UiToolbarConfig { return this.bar; }
  set toolbarConfig(config: UiToolbarConfig) {
    this.bar = config;
    if (this.current) { this.detach(); this.attach(); }
  }

  connectedCallback(): void {
    // The editor inside says when it is built (it may be defined after this element).
    this.addEventListener("rte-ready", this.onReady);
    this.attach();
  }

  disconnectedCallback(): void {
    this.removeEventListener("rte-ready", this.onReady);
    this.detach();
  }

  attributeChangedCallback(name: string): void {
    if (!this.current) return;
    if ((STYLE_ATTRIBUTES as readonly string[]).includes(name)) this.current.setStyle(this.look());
    else {
      // These are read when the interface is built, so it is built again.
      this.detach();
      this.attach();
    }
  }

  /** The interface, once it is built. */
  get ui(): Ui | undefined { return this.current; }

  /**
   * Everything about the look that attributes cannot say: icons, messages, tokens, classes. The `theme`, `scheme` and `density`
   * attributes win over the same names here.
   */
  get styleProvider(): StyleProvider { return this.extra; }
  set styleProvider(style: StyleProvider) {
    this.extra = style;
    this.current?.setStyle(this.look());
  }

  private readonly onReady = (): void => { if (!this.current) this.attach(); };

  private look(): StyleProvider {
    const given: Record<string, string> = {};
    for (const name of STYLE_ATTRIBUTES) {
      const value = this.getAttribute(name);
      if (value) given[name] = value;
    }
    return { ...this.extra, ...given };
  }

  private attach(): void {
    const host = this.querySelector<Host>("rte-editor");
    const editor = host?.editor;
    if (!host || !editor || this.current) return;
    this.current = createStandardUi(editor as UiEditor, {
      root: host, style: this.look(),
      selectionToolbar: this.hasAttribute("selection-toolbar"),
      contextMenu: this.hasAttribute("context-menu"),
      status: this.getAttribute("status") !== "false",
      toolbar: {
        ...(this.hasAttribute("layout") ? { layout: this.getAttribute("layout") ?? "" } : {}),
        sticky: this.hasAttribute("sticky"),
        overflow: this.hasAttribute("overflow"),
        ...this.bar,
      },
      fullscreen: this.hasAttribute("fullscreen"),
    });
  }

  private detach(): void {
    this.current?.destroy();
    this.current = undefined;
  }
}

/** Registers <rte-ui>. Safe to call more than once, and does nothing where there is no `customElements` (a server). */
export function defineUi(name = "rte-ui"): void {
  if (typeof customElements === "undefined") return;
  if (!customElements.get(name)) customElements.define(name, RteUiElement);
}
