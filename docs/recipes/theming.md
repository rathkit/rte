# Recipe: theming

The styled interface is drawn with about thirty-five CSS custom properties (`--rte-*`), named for what they are for (`--rte-accent`,
`--rte-border`, `--rte-radius-m`), not for a value. A theme is a small file that sets them; your brand is another small set on top. The
full list, the presets and the style provider are in [UI.md](UI.md).

<!-- live: rte/theming -->

## Pick a preset, change what is yours

```html
<link rel="stylesheet" href="/css/base.css">    <!-- @rathkit/rte-ui/base.css -->
<link rel="stylesheet" href="/css/light.css">   <!-- @rathkit/rte-themes/light.css -->
<link rel="stylesheet" href="/css/dark.css">    <!-- the other presets you will switch to -->
```

```js page:theming
import { createEditor } from "@rathkit/rte-core/standard";
import { createStandardUi } from "@rathkit/rte-ui/standard";

const editor = createEditor({ element: document.querySelector("#editor"), html: "<p>Hello</p>" });
const ui = createStandardUi(editor, {
  root: document.querySelector("#root"),
  style: {
    theme: "light",
    density: "compact",
    tokens: { "--rte-accent": "#0b6e4f", "--rte-radius-m": "2px" }, // yours: set on the root, they beat the preset
  },
});

// Switch at run time. Nothing is rebuilt: the editor, its content and its undo history stay as they are.
const dark = matchMedia("(prefers-color-scheme: dark)");
dark.addEventListener("change", () => ui.setStyle({ theme: dark.matches ? "dark" : "light", density: "compact", tokens: { "--rte-accent": "#59d1a5" } }));
```

- **Order.** The defaults in `base.css` (light values, used only when no theme is loaded), then the preset, then `tokens`, then your own CSS.
- **The preset `auto`** follows the system by itself, and `data-rte-scheme="light"` or `"dark"` on the root overrides it. Use it when
  you have no switch of your own.
- **A token you do not set** keeps the preset's value, so a brand needs only its accent and its radius, not thirty-five values.
- **Fonts** are named by tokens (`--rte-font-ui`, `--rte-font-content`) and not loaded: load yours and set the names.

## Check your colors

A theme is only as readable as its worst pair. The presets are tested pair by pair (text at least 4.5:1, the edges of controls and the
focus ring at least 3:1), and a brand color that replaces `--rte-accent` or `--rte-focus-color` needs the same check. The contrast of two
CSS colors, as the WCAG defines it, is a few lines:

```js run:theming-contrast
const channel = (c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const luminance = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b); };
const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

// The accent of the example above, as text or a border on the light preset's surface, and its text on top of it.
const onSurface = contrast("#0b6e4f", "#ffffff");
const text = contrast("#ffffff", "#0b6e4f");
```

Run it for every pair a token is used in: `--rte-accent` against `--rte-surface` (3:1 as a border or icon, 4.5:1 as text) and
`--rte-accent-fg` against `--rte-accent`. The high-contrast preset is the one for people who need more; do not replace its tokens.

## Icons and words

`icons` replaces any icon with an `<svg>` you trust (it is parsed in a `<template>`; script and event handlers are refused, and the item
shows its words instead), and `messages` renames any item or message, including for another language
([LOCALIZATION.md](LOCALIZATION.md)). Neither needs a build step.
