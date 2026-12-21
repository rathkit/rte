---
title: "@rathkit/rte-compat-quill"
description: "Moves a page off Quill in steps: builds the editor from a Quill settings object and answers its methods and events, with a table of what each one comes to."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

`@rathkit/rte-compat-quill` 0.7.0-beta.2

Moves a page off Quill in steps: builds the editor from a Quill settings object and answers its methods and events, with a table of what each one comes to.

## Example

This is the example in the package README, built and run as written by the checks in `docs/SUPPORT.md`.

```js
import "@rathkit/rte-element/define";
import { compat } from "@rathkit/rte-compat-quill";

// What the page passed to `new Quill(host, options)`.
const quill = compat.mount(document.getElementById("editor"), {
  theme: "snow",
  placeholder: "Write here",
  modules: { toolbar: ["bold", "italic", { list: "ordered" }, "link"] },
});

quill.on("text-change", (delta, oldDelta, source) => console.log(quill.getText()));
quill.setText("Hello");
```

## `@rathkit/rte-compat-quill`

### `DeltaLike`

Interface. Import it from `@rathkit/rte-compat-quill`.

A delta as the other editor writes it.

```ts
export interface DeltaLike {
    ops: Op[];
}
```

### `Op`

Interface. Import it from `@rathkit/rte-compat-quill`.

One operation of a delta.

```ts
export interface Op {
    insert: string | Record<string, unknown>;
    attributes?: Record<string, unknown>;
}
```

### `compat`

Constant. Import it from `@rathkit/rte-compat-quill`.

Quill 2.0.3, as a compatibility package: `compat.mount(host, quillOptions)`.

```ts
export declare const compat: import("@rathkit/rte-compat-core").Compat;
```

### `deltaFromHtml`

Function. Import it from `@rathkit/rte-compat-quill`.

A delta for the HTML our editor writes: paragraphs, headings, quotes, code blocks, lists, and the inline marks both have. What has no
counterpart (tables, colors, fonts, sizes, footnotes, embeds other than images) is not in the delta.

```ts
export declare function deltaFromHtml(html: string): DeltaLike;
```

### `htmlFromDelta`

Function. Import it from `@rathkit/rte-compat-quill`.

The HTML for a delta. Lists become one list for each run of items of one kind (indent is not kept); formats we have no counterpart for are left out.

```ts
export declare function htmlFromDelta(delta: DeltaLike): string;
```
