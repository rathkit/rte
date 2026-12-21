---
title: "@rathkit/rte-compat-tiptap"
description: "Moves a page off Tiptap in steps: builds the editor from a Tiptap settings object and answers its methods and events, with a table of what each one comes to."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

`@rathkit/rte-compat-tiptap` 0.7.0-beta.2

Moves a page off Tiptap in steps: builds the editor from a Tiptap settings object and answers its methods and events, with a table of what each one comes to.

## Example

This is the example in the package README, built and run as written by the checks in `docs/SUPPORT.md`.

```js
import "@rathkit/rte-element/define";
import { compat } from "@rathkit/rte-compat-tiptap";

// What the page passed to `new Editor(options)`.
const editor = compat.mount(document.getElementById("editor"), {
  content: "<p>Hello</p>",
  autofocus: true,
  onUpdate: () => console.log("changed"),
});

editor.chain().focus().toggleBold().run();
console.log(editor.getHTML());
```

## `@rathkit/rte-compat-tiptap`

### `compat`

Constant. Import it from `@rathkit/rte-compat-tiptap`.

Tiptap (v3-era documentation), as a compatibility package: `compat.mount(host, tiptapOptions)`.

```ts
export declare const compat: import("@rathkit/rte-compat-core").Compat;
```
