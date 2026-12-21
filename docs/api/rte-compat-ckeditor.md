---
title: "@rathkit/rte-compat-ckeditor"
description: "Moves a page off CKEditor 5 in steps: builds the editor from a CKEditor 5 settings object and answers its methods and events, with a table of what each one comes to."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

`@rathkit/rte-compat-ckeditor` 0.7.0-beta.2

Moves a page off CKEditor 5 in steps: builds the editor from a CKEditor 5 settings object and answers its methods and events, with a table of what each one comes to.

## Example

This is the example in the package README, built and run as written by the checks in `docs/SUPPORT.md`.

```js
import "@rathkit/rte-element/define";
import { compat } from "@rathkit/rte-compat-ckeditor";

// What the page gave the editor's create call.
const ck = compat.mount(document.getElementById("editor"), {
  initialData: "<p>Hello</p>",
  placeholder: "Write here",
  toolbar: ["undo", "redo", "|", "bold", "italic", "|", "link"],
});

ck.execute("bold");
console.log(ck.getData());
```

## `@rathkit/rte-compat-ckeditor`

### `compat`

Constant. Import it from `@rathkit/rte-compat-ckeditor`.

CKEditor 5 (API pages of 2026-12), as a compatibility package: `compat.mount(host, config)`.

```ts
export declare const compat: import("@rathkit/rte-compat-core").Compat;
```
