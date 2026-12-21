---
title: "@rathkit/rte-compat-froala"
description: "Moves a page off Froala in steps: builds the editor from a Froala settings object and answers its methods and events, with a table of what each one comes to."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

`@rathkit/rte-compat-froala` 0.7.0-beta.2

Moves a page off Froala in steps: builds the editor from a Froala settings object and answers its methods and events, with a table of what each one comes to.

## Example

This is the example in the package README, built and run as written by the checks in `docs/SUPPORT.md`.

```js
import "@rathkit/rte-element/define";
import { compat } from "@rathkit/rte-compat-froala";

// What the page gave the editor.
const froala = compat.mount(document.getElementById("editor"), {
  placeholderText: "Write here",
  toolbarButtons: ["undo", "redo", "|", "bold", "italic", "|", "insertLink"],
  events: { contentChanged: () => console.log("changed") },
});

froala.html.set("<p>Hello</p>");
console.log(froala.html.get());
```

## `@rathkit/rte-compat-froala`

### `compat`

Constant. Import it from `@rathkit/rte-compat-froala`.

Froala Editor 5.6, as a compatibility package: `compat.mount(host, options)`.

```ts
export declare const compat: import("@rathkit/rte-compat-core").Compat;
```
