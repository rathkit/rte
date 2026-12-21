---
title: "@rathkit/rte-compat-trix"
description: "Moves a page off Trix in steps: builds the editor from a Trix settings object and answers its methods and events, with a table of what each one comes to."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

`@rathkit/rte-compat-trix` 0.7.0-beta.2

Moves a page off Trix in steps: builds the editor from a Trix settings object and answers its methods and events, with a table of what each one comes to.

## Example

This is the example in the package README, built and run as written by the checks in `docs/SUPPORT.md`.

```js
import "@rathkit/rte-element/define";
import { compat } from "@rathkit/rte-compat-trix";

// What the page set on `<trix-editor>`: its attributes and properties.
const trix = compat.mount(document.getElementById("editor"), { placeholder: "Write here", autofocus: true });

trix.on("trix-change", () => console.log("changed"));
trix.insertString("Hello");
trix.activateAttribute("bold");
```

## `@rathkit/rte-compat-trix`

### `compat`

Constant. Import it from `@rathkit/rte-compat-trix`.

Trix 2.1.21, as a compatibility package: `compat.mount(host, attributes)`.

```ts
export declare const compat: import("@rathkit/rte-compat-core").Compat;
```
