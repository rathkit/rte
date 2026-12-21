---
title: "@rathkit/rte-themes"
description: "Preset themes for the Rathkit RTE interface: design token values, as plain CSS."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

`@rathkit/rte-themes` 0.7.0-beta.2

Preset themes for the Rathkit RTE interface: design token values, as plain CSS.

## Example

This is the example in the package README, built and run as written by the checks in `docs/SUPPORT.md`.

```js
import { createEditor } from "@rathkit/rte-core/standard";
import { createStandardUi } from "@rathkit/rte-ui/standard";
import "@rathkit/rte-ui/base.css";
import "@rathkit/rte-themes/dark.css";

const root = document.createElement("div");
document.body.append(root);
const surface = document.createElement("div");
surface.setAttribute("aria-label", "Body");

const editor = createEditor({ element: surface, html: "<p>Hello</p>" });
editor.subscribe(() => console.log(editor.getHtml()));
createStandardUi(editor, { root, style: { theme: "dark" } });
```

## `@rathkit/rte-themes`

### `THEMES`

Constant. Import it from `@rathkit/rte-themes`.

Themes that ship as CSS files in this package.

```ts
export declare const THEMES: readonly ["light", "dark", "auto", "high-contrast"];
```

### `TOKENS`

Constant. Import it from `@rathkit/rte-themes`.

The name of every design token (CSS custom property) the themes set and the interface reads.

```ts
export declare const TOKENS: readonly ["--rte-accent", "--rte-accent-fg", "--rte-accent-subtle", "--rte-bg", "--rte-border", "--rte-border-subtle", "--rte-border-width", "--rte-brand", "--rte-brand-text", "--rte-control-active", "--rte-control-hover", "--rte-control-size", "--rte-danger", "--rte-fg", "--rte-fg-muted", "--rte-focus-color", "--rte-focus-offset", "--rte-focus-width", "--rte-font-content", "--rte-font-heading", "--rte-font-mono", "--rte-font-size", "--rte-font-ui", "--rte-line-height", "--rte-motion-duration", "--rte-radius-m", "--rte-radius-s", "--rte-selection-bg", "--rte-shadow-popover", "--rte-space-1", "--rte-space-2", "--rte-space-3", "--rte-space-4", "--rte-surface", "--rte-surface-raised"];
```

### `ThemeName`

Type. Import it from `@rathkit/rte-themes`.

The name of a preset theme: `light`, `dark`, `auto` and the rest.

```ts
export type ThemeName = (typeof THEMES)[number];
```

### `TokenName`

Type. Import it from `@rathkit/rte-themes`.

The name of a design token, such as `--rte-accent`.

```ts
export type TokenName = (typeof TOKENS)[number];
```
