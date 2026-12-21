---
title: "@rathkit/rte-compat-jodit"
description: "Moves a page off Jodit in steps: builds the editor from a Jodit settings object and answers its methods and events, with a table of what each one comes to."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

`@rathkit/rte-compat-jodit` 0.7.0-beta.2

Moves a page off Jodit in steps: builds the editor from a Jodit settings object and answers its methods and events, with a table of what each one comes to.

## Example

This is the example in the package README, built and run as written by the checks in `docs/SUPPORT.md`.

```js
import "@rathkit/rte-element/define";
import { compat } from "@rathkit/rte-compat-jodit";

// What the page gave the editor.
const jodit = compat.mount(document.getElementById("editor"), {
  placeholder: "Write here",
  buttons: "undo,redo,|,bold,italic,|,ul,ol,|,link",
  events: { change: () => console.log("changed") },
});

jodit.setEditorValue("<p>Hello</p>");
console.log(jodit.getEditorValue());
```

## `@rathkit/rte-compat-jodit`

### `compat`

Constant. Import it from `@rathkit/rte-compat-jodit`.

Jodit 4.13.9, as a compatibility package: `compat.mount(host, options)`.

```ts
export declare const compat: import("@rathkit/rte-compat-core").Compat;
```
