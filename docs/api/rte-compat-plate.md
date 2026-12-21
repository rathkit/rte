---
title: "@rathkit/rte-compat-plate"
description: "Moves a page off Plate in steps: builds the editor from a Plate settings object and answers its methods and events, with a table of what each one comes to."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

`@rathkit/rte-compat-plate` 0.7.0-beta.2

Moves a page off Plate in steps: builds the editor from a Plate settings object and answers its methods and events, with a table of what each one comes to.

## Example

This is the example in the package README, built and run as written by the checks in `docs/SUPPORT.md`.

```js
import "@rathkit/rte-element/define";
import { compat } from "@rathkit/rte-compat-plate";

// What the page gave the editor and the content component.
const plate = compat.mount(document.getElementById("editor"), {
  value: [{ type: "p", children: [{ text: "Hello" }] }],
  placeholder: "Write here",
  onChange: ({ value }) => console.log(value),
});

plate.tf.toggleMark("bold");
console.log(plate.api.string());
```

## `@rathkit/rte-compat-plate`

### `compat`

Constant. Import it from `@rathkit/rte-compat-plate`.

Plate (53 and 54 beta, partial), as a compatibility package: `compat.mount(host, options)`.

```ts
export declare const compat: import("@rathkit/rte-compat-core").Compat;
```

### `htmlFromNodes`

Function. Import it from `@rathkit/rte-compat-plate`.

HTML for a Plate value made of the usual elements (paragraphs, headings, quotes, lists, links, code) and the bold, italic, underline, strikethrough and code marks.

```ts
export declare function htmlFromNodes(nodes: readonly Node[]): string;
```
