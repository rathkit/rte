---
title: "@rathkit/rte-element"
description: "The editor as a custom element, <rte-editor>, for any page or framework: form-associated, with properties, attributes and events."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

`@rathkit/rte-element` 0.7.0-beta.2

The editor as a custom element, <rte-editor>, for any page or framework: form-associated, with properties, attributes and events.

## Entry points

| Import | Names |
| --- | --- |
| `@rathkit/rte-element` | 4 |
| `@rathkit/rte-element/define` | 0 |

## Example

This is the example in the package README, built and run as written by the checks in `docs/SUPPORT.md`.

```html
<script type="module">
  import "@rathkit/rte-element/define";
</script>

<form>
  <rte-editor name="body" label="Body"><p>Start here</p></rte-editor>
</form>
<script>
  document.querySelector("rte-editor").addEventListener("rte-change", (e) => console.log(e.detail.html));
</script>
```

## `@rathkit/rte-element`

### `RteEditorElement`

Class. Import it from `@rathkit/rte-element`.

The `<rte-editor>` element: the editor as a custom element that takes part in a native form.

```ts
export declare class RteEditorElement extends ElementBase {
    static formAssociated: boolean;
    static observedAttributes: string[];
    private internals;
    private surface;
    private current;
    private html;
    private defaultHtml;
    private opts;
    private stop;
    private atFocus;
    /** Whether a disabled `<fieldset>` around the element disables it. */
    private formDisabled;
    private resolveReady;
    private ready;
    constructor();
    /** Problems found before there is an editor to report them, on the same channel (`options.onWarning`, else the console). */
    private warn;
    connectedCallback(): void;
    disconnectedCallback(): void;
    attributeChangedCallback(name: string, _old: string | null, value: string | null): void;
    formResetCallback(): void;
    formDisabledCallback(disabled: boolean): void;
    formStateRestoreCallback(state: string | File | FormData | null): void;
    get form(): HTMLFormElement | null;
    get name(): string;
    set name(value: string);
    get validity(): ValidityState | undefined;
    checkValidity(): boolean;
    reportValidity(): boolean;
    /** The document as HTML. Setting it replaces the document and clears the undo history. */
    get value(): string;
    set value(html: string);
    get readOnly(): boolean;
    set readOnly(value: boolean);
    get disabled(): boolean;
    set disabled(value: boolean);
    /** The editor inside, once it exists: for commands, plugins and subscriptions. */
    get editor(): Editor | undefined;
    /** Resolves with the editor once the element is connected and the editor is built. */
    whenReady(): Promise<Editor>;
    /** Options only code can give (an upload function, more plugins). Set them before the element is connected. */
    get options(): RteElementOptions;
    set options(options: RteElementOptions);
    focus(): void;
    private changed;
    private announce;
    /** Brings the form value and validity up to date. */
    private sync;
    private isEmpty;
    private onFocusIn;
    private onFocusOut;
}
```

### `RteElementOptions`

Type. Import it from `@rathkit/rte-element`.

Options an app can only pass as code (functions, plugin lists): everything in the standard editor's options except what attributes control.

```ts
export type RteElementOptions = Omit<StandardOptions, "element" | "html" | "readOnly" | "disabled">;
```

### `RteToolbarElement`

Class. Import it from `@rathkit/rte-element`.

The `<rte-toolbar>` element: a plain, unstyled toolbar for an editor, with the keyboard and screen reader behavior built in.

```ts
export declare class RteToolbarElement extends ElementBase {
    static observedAttributes: string[];
    private toolbar;
    private unbind;
    private unwatch;
    private building;
    private given;
    /** Which items and when (see `ToolbarConfig`). What it gives wins over the `layout` attribute. */
    get config(): ToolbarConfig;
    set config(config: ToolbarConfig);
    connectedCallback(): void;
    disconnectedCallback(): void;
    attributeChangedCallback(): void;
    /** The editor this toolbar belongs to: the element named by `for`, else the nearest <rte-editor> beside or around it. */
    private target;
    private teardown;
    private build;
}
```

### `define`

Function. Import it from `@rathkit/rte-element`.

Registers the elements. Safe to call more than once, and does nothing where there is no `customElements` (a server).

```ts
export declare function define(names?: {
    readonly editor?: string;
    readonly toolbar?: string;
}): void;
```

## `@rathkit/rte-element/define`

Nothing is exported from here by name (a stylesheet or a module that defines elements when it is imported).
