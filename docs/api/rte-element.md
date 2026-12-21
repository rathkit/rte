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

Value. Import it from `@rathkit/rte-element`.

### `RteElementOptions`

Type. Import it from `@rathkit/rte-element`.

### `RteToolbarElement`

Value. Import it from `@rathkit/rte-element`.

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
