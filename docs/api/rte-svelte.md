---
title: "@rathkit/rte-svelte"
description: "The editor for Svelte: stores and an action over the headless layer, with no editor or accessibility logic of its own."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

`@rathkit/rte-svelte` 0.7.0-beta.2

The editor for Svelte: stores and an action over the headless layer, with no editor or accessibility logic of its own.

## Example

This is the example in the package README, built and run as written by the checks in `docs/SUPPORT.md`.

```svelte
<script>
  import { rteEditor, command } from "@rathkit/rte-svelte";
  let editor;
  $: bold = editor && command(editor, "format.bold");
</script>

<button aria-pressed={$bold?.active} on:click={() => editor.commands.run("format.bold")}>Bold</button>
<div aria-label="Body" use:rteEditor={{ html: "<p>Hello</p>", onReady: (e) => (editor = e), onChange: (html) => console.log(html) }}></div>
```

## `@rathkit/rte-svelte`

### `RteActionOptions`

Interface. Import it from `@rathkit/rte-svelte`.

What the `rteEditor` action takes: the editor's options, the starting HTML, whether it is read-only or disabled, a label, and
the callbacks. Changes to it are applied through `update`.

```ts
export interface RteActionOptions extends Omit<StandardOptions, "element" | "html" | "readOnly" | "disabled"> {
    /** The starting HTML. */
    html?: string;
    readOnly?: boolean;
    /** Read-only, and not focusable or in the tab order. Live: changes in `update` apply. */
    disabled?: boolean;
    /** Called with the HTML after each change that alters it. */
    onChange?: (html: string) => void;
    /** Called once the editor exists. */
    onReady?: (editor: Editor) => void;
    /** Called when the editor gains the focus. */
    onFocus?: (editor: Editor) => void;
    /** Called when the editor loses the focus. */
    onBlur?: (editor: Editor) => void;
    /** Called when the selection moves or changes. */
    onSelection?: (selection: Selection) => void;
}
```

### `command`

Function. Import it from `@rathkit/rte-svelte`.

One command's state: whether it can run, whether it is on, its value.

```ts
export declare function command(editor: HeadlessEditor, name: string): Readable<CommandState>;
```

### `rteEditor`

Function. Import it from `@rathkit/rte-svelte`.

A Svelte action that makes the editor in the element it is used on. It returns `update` and `destroy`.

```ts
export declare function rteEditor(element: HTMLElement, options?: RteActionOptions): {
    update(next: RteActionOptions): void;
    destroy(): void;
};
```

### `selector`

Function. Import it from `@rathkit/rte-svelte`.

One value worked out from the editor state. Subscribers hear about it only when that value changes.

```ts
export declare function selector<T>(editor: HeadlessEditor, select: (snapshot: EditorSnapshot) => T, equals?: (a: T, b: T) => boolean): Readable<T>;
```
