---
title: "@rathkit/rte-compat-editorjs"
description: "Moves a page off Editor.js in steps: builds the editor from a Editor.js settings object and answers its methods and events, with a table of what each one comes to."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

`@rathkit/rte-compat-editorjs` 0.7.0-beta.2

Moves a page off Editor.js in steps: builds the editor from a Editor.js settings object and answers its methods and events, with a table of what each one comes to.

## Example

This is the example in the package README, built and run as written by the checks in `docs/SUPPORT.md`.

```js
import "@rathkit/rte-element/define";
import { compat } from "@rathkit/rte-compat-editorjs";

// What the page gave the editor's constructor; the host is the holder.
const editor = compat.mount(document.getElementById("editor"), {
  data: { blocks: [{ type: "paragraph", data: { text: "Hello" } }] },
  placeholder: "Write here",
  onChange: async (api) => console.log(await api.saver.save()),
});

const output = await editor.save();
console.log(output.blocks);
```

## `@rathkit/rte-compat-editorjs`

### `BlockData`

Type. Import it from `@rathkit/rte-compat-editorjs`.

The output of a save: the blocks, with the time and a version.

```ts
export type BlockData = {
    time?: number;
    blocks: Block[];
    version?: string;
};
```

### `blocksFromHtml`

Function. Import it from `@rathkit/rte-compat-editorjs`.

Blocks for the editor's HTML: paragraphs, headings, lists (one level), quotes, code, rules and images; anything else is read as a paragraph of its text.

```ts
export declare function blocksFromHtml(html: string): Block[];
```

### `compat`

Constant. Import it from `@rathkit/rte-compat-editorjs`.

Editor.js 2.8, as a compatibility package: `compat.mount(holder, config)`.

```ts
export declare const compat: import("@rathkit/rte-compat-core").Compat;
```

### `htmlFromBlocks`

Function. Import it from `@rathkit/rte-compat-editorjs`.

HTML for blocks of the usual types; the text of a block is HTML already (links, bold, italic), as the other editor writes it. Other types become nothing.

```ts
export declare function htmlFromBlocks(blocks: readonly Block[]): string;
```
