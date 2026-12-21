---
title: "@rathkit/rte-compat-lexical"
description: "Moves a page off Lexical in steps: builds the editor from a Lexical settings object and answers its methods and events, with a table of what each one comes to."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

`@rathkit/rte-compat-lexical` 0.7.0-beta.2

Moves a page off Lexical in steps: builds the editor from a Lexical settings object and answers its methods and events, with a table of what each one comes to.

## Example

This is the example in the package README, built and run as written by the checks in `docs/SUPPORT.md`.

```js
import "@rathkit/rte-element/define";
import { compat } from "@rathkit/rte-compat-lexical";

// What the page gave `createEditor` and the composer.
const lexical = compat.mount(document.getElementById("editor"), {
  namespace: "notes",
  editable: true,
  placeholder: "Write here",
});

lexical.registerUpdateListener(() => console.log("changed"));
lexical.dispatchCommand({ type: "FORMAT_TEXT_COMMAND" }, "bold");
```

## `@rathkit/rte-compat-lexical`

### `compat`

Constant. Import it from `@rathkit/rte-compat-lexical`.

Lexical (documentation of 2026-12), as a compatibility package: `compat.mount(host, config)`.

```ts
export declare const compat: import("@rathkit/rte-compat-core").Compat;
```
