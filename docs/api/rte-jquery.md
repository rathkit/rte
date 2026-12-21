---
title: "@rathkit/rte-jquery"
description: "The editor for jQuery: $(el).rteEditor(options) over the custom element, with rte:change events."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

`@rathkit/rte-jquery` 0.7.0-beta.2

The editor for jQuery: $(el).rteEditor(options) over the custom element, with rte:change events.

## Example

This is the example in the package README, built and run as written by the checks in `docs/SUPPORT.md`.

```js
import $ from "jquery";
import "@rathkit/rte-element/define";
import { install } from "@rathkit/rte-jquery";

install($);
// in a page with <div id="editor"></div>
$("#editor").rteEditor({ label: "Body", html: "<p>Hello</p>" });
$("#editor").on("rte:change", (event, html) => console.log(html));
$("#editor").rteEditor("html");               // read it; rteEditor("html", "<p>x</p>") replaces it
```

## `@rathkit/rte-jquery`

### `RteJqueryOptions`

Interface. Import it from `@rathkit/rte-jquery`.

What `$(el).rteEditor(options)` takes: the editor's options, the starting HTML, whether it is read-only or disabled, and a label.

```ts
export interface RteJqueryOptions extends RteElementOptions {
    /** The starting HTML. */
    html?: string;
    readOnly?: boolean;
    /** Read-only, and not focusable or in the tab order. */
    disabled?: boolean;
    /** The name screen readers announce for the editing surface. */
    label: string;
}
```

### `install`

Function. Import it from `@rathkit/rte-jquery`.

Adds `.rteEditor()` to jQuery:
- `$(el).rteEditor({ label, html, ... })` turns the element into an editor, once;
- `$(el).rteEditor("html")` reads the HTML of the first element, `$(el).rteEditor("html", "<p>x</p>")` replaces it;
- `$(el).rteEditor("editor")` gives the editor of the first element (a promise, because it is built when the element connects);
- `$(el).rteEditor("destroy")` removes it.
Changes arrive as `rte:change` events with the HTML as the second argument to the handler.

```ts
export declare function install($?: JQueryLike): void;
```
