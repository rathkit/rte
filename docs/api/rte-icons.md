---
title: "@rathkit/rte-icons"
description: "The icons the editor interface uses, one SVG string each."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

`@rathkit/rte-icons` 0.7.0-beta.2

The icons the editor interface uses, one SVG string each.

## Example

This is the example in the package README, built and run as written by the checks in `docs/SUPPORT.md`.

```js
import { bold, defaultIcons } from "@rathkit/rte-icons";

const button = document.createElement("button");
button.setAttribute("aria-label", "Bold");
button.innerHTML = bold;                      // one icon, so a bundler keeps only what you import
document.body.append(button);

console.log(Object.keys(defaultIcons).length, "icons by the names interface items use");
```

## `@rathkit/rte-icons`

### `alignCenter`

Constant. Import it from `@rathkit/rte-icons`.

The align center icon, an SVG string drawn with `currentColor`.

```ts
export declare const alignCenter = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M4 6h16M7 10h10M4 14h16M7 18h10\"/></svg>";
```

### `alignJustify`

Constant. Import it from `@rathkit/rte-icons`.

The align justify icon, an SVG string drawn with `currentColor`.

```ts
export declare const alignJustify = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M4 6h16M4 10h16M4 14h16M4 18h16\"/></svg>";
```

### `alignLeft`

Constant. Import it from `@rathkit/rte-icons`.

The align left icon, an SVG string drawn with `currentColor`.

```ts
export declare const alignLeft = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M4 6h16M4 10h10M4 14h16M4 18h10\"/></svg>";
```

### `alignRight`

Constant. Import it from `@rathkit/rte-icons`.

The align right icon, an SVG string drawn with `currentColor`.

```ts
export declare const alignRight = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M4 6h16M10 10h10M4 14h16M10 18h10\"/></svg>";
```

### `anchor`

Constant. Import it from `@rathkit/rte-icons`.

An anchor: a named place in the document.

```ts
export declare const anchor = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><circle cx=\"12\" cy=\"5\" r=\"2\"/><path d=\"M12 7v14M8 11h8M5 14a7 7 0 0 0 14 0\"/></svg>";
```

### `bold`

Constant. Import it from `@rathkit/rte-icons`.

The bold icon, an SVG string drawn with `currentColor`.

```ts
export declare const bold = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M7 5h6a3.5 3.5 0 0 1 0 7H7z\"/><path d=\"M7 12h7a3.5 3.5 0 0 1 0 7H7z\"/></svg>";
```

### `cellStyle`

Constant. Import it from `@rathkit/rte-icons`.

The cell style icon, an SVG string drawn with `currentColor`.

```ts
export declare const cellStyle = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z\"/><path d=\"M4 12h16M12 4v16\"/><path d=\"M13.500 5.500h5v5h-5zM5.500 13.500h5v5h-5z\"/></svg>";
```

### `check`

Constant. Import it from `@rathkit/rte-icons`.

The check icon, an SVG string drawn with `currentColor`.

```ts
export declare const check = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"m5 12.5 5 5L19 7\"/></svg>";
```

### `checklist`

Constant. Import it from `@rathkit/rte-icons`.

The checklist icon, an SVG string drawn with `currentColor`.

```ts
export declare const checklist = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"m3.500 6 1.500 1.500L8 4.500M3.500 17.500 5 19l3-3M12 6h9M12 12h9M12 18h9\"/></svg>";
```

### `chevronDown`

Constant. Import it from `@rathkit/rte-icons`.

The chevron down icon, an SVG string drawn with `currentColor`.

```ts
export declare const chevronDown = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"m6 9 6 6 6-6\"/></svg>";
```

### `chevronUp`

Constant. Import it from `@rathkit/rte-icons`.

The chevron up icon, an SVG string drawn with `currentColor`.

```ts
export declare const chevronUp = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"m6 15 6-6 6 6\"/></svg>";
```

### `clearFormat`

Constant. Import it from `@rathkit/rte-icons`.

The clear format icon, an SVG string drawn with `currentColor`.

```ts
export declare const clearFormat = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M5 6h11M10.5 6 8 18\"/><path d=\"m14 14 6 6M20 14l-6 6\"/></svg>";
```

### `close`

Constant. Import it from `@rathkit/rte-icons`.

The close icon, an SVG string drawn with `currentColor`.

```ts
export declare const close = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M6 6l12 12M18 6 6 18\"/></svg>";
```

### `code`

Constant. Import it from `@rathkit/rte-icons`.

The code icon, an SVG string drawn with `currentColor`.

```ts
export declare const code = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"m16 18 6-6-6-6\"/><path d=\"m8 6-6 6 6 6\"/></svg>";
```

### `codeBlock`

Constant. Import it from `@rathkit/rte-icons`.

The code block icon, an SVG string drawn with `currentColor`.

```ts
export declare const codeBlock = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z\"/><path d=\"m10 10-2 2 2 2M14 10l2 2-2 2\"/></svg>";
```

### `defaultIcons`

Constant. Import it from `@rathkit/rte-icons`.

The default icons icon, an SVG string drawn with `currentColor`.

```ts
export declare const defaultIcons: Readonly<Record<string, string>>;
```

### `directionLtr`

Constant. Import it from `@rathkit/rte-icons`.

The direction ltr icon, an SVG string drawn with `currentColor`.

```ts
export declare const directionLtr = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M11 4H8.5a3.5 3.5 0 0 0 0 7H11M11 4v10M15 4v10\"/><path d=\"M4 19h15M16 16l3 3-3 3\"/></svg>";
```

### `directionRtl`

Constant. Import it from `@rathkit/rte-icons`.

The direction rtl icon, an SVG string drawn with `currentColor`.

```ts
export declare const directionRtl = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M13 4h2.5a3.5 3.5 0 0 1 0 7H13M13 4v10M9 4v10\"/><path d=\"M20 19H5M8 16l-3 3 3 3\"/></svg>";
```

### `embed`

Constant. Import it from `@rathkit/rte-icons`.

A frame with a play mark: the Embed button.

```ts
export declare const embed = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z\"/><path d=\"M10 9.5v5l4.5-2.5z\"/></svg>";
```

### `footnote`

Constant. Import it from `@rathkit/rte-icons`.

The footnote icon, an SVG string drawn with `currentColor`.

```ts
export declare const footnote = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M4 19V7h7M4 13h5M16 6v6M14 8l2-2M5 22h14\"/></svg>";
```

### `fullscreen`

Constant. Import it from `@rathkit/rte-icons`.

The fullscreen icon, an SVG string drawn with `currentColor`.

```ts
export declare const fullscreen = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5\"/></svg>";
```

### `highlight`

Constant. Import it from `@rathkit/rte-icons`.

The highlight icon, an SVG string drawn with `currentColor`.

```ts
export declare const highlight = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"m9 11 6 6M13 4l7 7-8 8H6v-6z\"/><path d=\"M4 21h8\"/></svg>";
```

### `image`

Constant. Import it from `@rathkit/rte-icons`.

The image icon, an SVG string drawn with `currentColor`.

```ts
export declare const image = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z\"/><circle cx=\"9\" cy=\"9\" r=\"1.5\"/><path d=\"m20 15-4-4-9 9\"/></svg>";
```

### `imageProperties`

Constant. Import it from `@rathkit/rte-icons`.

The image properties icon, an SVG string drawn with `currentColor`.

```ts
export declare const imageProperties = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M13 20H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v6\"/><circle cx=\"9\" cy=\"9\" r=\"1.5\"/><path d=\"m13 20 0-3 5-5 3 3-5 5z\"/></svg>";
```

### `imageUpload`

Constant. Import it from `@rathkit/rte-icons`.

The image upload icon, an SVG string drawn with `currentColor`.

```ts
export declare const imageUpload = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M13 20H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v8\"/><circle cx=\"9\" cy=\"9\" r=\"1.5\"/><path d=\"m4 17 4-4 3 3\"/><path d=\"M18 21v-6M15 18l3-3 3 3\"/></svg>";
```

### `indent`

Constant. Import it from `@rathkit/rte-icons`.

The indent icon, an SVG string drawn with `currentColor`.

```ts
export declare const indent = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M4 6h16M12 10h8M12 14h8M4 18h16\"/><path d=\"m4 9 3 3-3 3\"/></svg>";
```

### `italic`

Constant. Import it from `@rathkit/rte-icons`.

The italic icon, an SVG string drawn with `currentColor`.

```ts
export declare const italic = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M19 4h-9M14 20H5M15 4 9 20\"/></svg>";
```

### `keyboard`

Constant. Import it from `@rathkit/rte-icons`.

The keyboard icon, an SVG string drawn with `currentColor`.

```ts
export declare const keyboard = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M4 6h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z\"/><path d=\"M7 10h.01M11 10h.01M15 10h.01M7 14h10\"/></svg>";
```

### `link`

Constant. Import it from `@rathkit/rte-icons`.

The link icon, an SVG string drawn with `currentColor`.

```ts
export declare const link = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1\"/><path d=\"M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1\"/></svg>";
```

### `linkOpen`

Constant. Import it from `@rathkit/rte-icons`.

Open a link: an arrow out of a box.

```ts
export declare const linkOpen = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M14 4h6v6M20 4l-9 9\"/><path d=\"M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5\"/></svg>";
```

### `listBulleted`

Constant. Import it from `@rathkit/rte-icons`.

The list bulleted icon, an SVG string drawn with `currentColor`.

```ts
export declare const listBulleted = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M9 6h11M9 12h11M9 18h11\"/><circle cx=\"4.5\" cy=\"6\" r=\"1\"/><circle cx=\"4.5\" cy=\"12\" r=\"1\"/><circle cx=\"4.5\" cy=\"18\" r=\"1\"/></svg>";
```

### `listDefinition`

Constant. Import it from `@rathkit/rte-icons`.

The list definition icon, an SVG string drawn with `currentColor`.

```ts
export declare const listDefinition = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M4 6h8M7 9.5h13M4 14.5h8M7 18h13\"/></svg>";
```

### `listNumbered`

Constant. Import it from `@rathkit/rte-icons`.

The list numbered icon, an SVG string drawn with `currentColor`.

```ts
export declare const listNumbered = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M10 6h10M10 12h10M10 18h10\"/><path d=\"M4.3 5.4 5.7 4.3v4M4 11.2a1.4 1.4 0 0 1 2.8.4c0 1-1.3 1.5-2.8 2.7H7M4 16.5h2.8l-1.3 1.6a1.3 1.3 0 1 1-1.5 1.9\" stroke-width=\"1\"/></svg>";
```

### `outdent`

Constant. Import it from `@rathkit/rte-icons`.

The outdent icon, an SVG string drawn with `currentColor`.

```ts
export declare const outdent = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M4 6h16M12 10h8M12 14h8M4 18h16\"/><path d=\"m7 9-3 3 3 3\"/></svg>";
```

### `quote`

Constant. Import it from `@rathkit/rte-icons`.

The quote icon, an SVG string drawn with `currentColor`.

```ts
export declare const quote = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M5 8h5v6H6.5a1.5 1.5 0 0 1-1.5-1.5zM14 8h5v6h-3.5a1.5 1.5 0 0 1-1.5-1.5z\"/><path d=\"M7 14v2M16 14v2\"/></svg>";
```

### `redo`

Constant. Import it from `@rathkit/rte-icons`.

The redo icon, an SVG string drawn with `currentColor`.

```ts
export declare const redo = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"m15 14 5-5-5-5\"/><path d=\"M20 9H9.5a5.5 5.5 0 0 0 0 11H13\"/></svg>";
```

### `rule`

Constant. Import it from `@rathkit/rte-icons`.

The rule icon, an SVG string drawn with `currentColor`.

```ts
export declare const rule = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M4 12h16\"/><path d=\"M8 6h8M8 18h8\"/></svg>";
```

### `search`

Constant. Import it from `@rathkit/rte-icons`.

The search icon, an SVG string drawn with `currentColor`.

```ts
export declare const search = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><circle cx=\"11\" cy=\"11\" r=\"6\"/><path d=\"m20 20-4.5-4.5\"/></svg>";
```

### `source`

Constant. Import it from `@rathkit/rte-icons`.

The source icon, an SVG string drawn with `currentColor`.

```ts
export declare const source = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"m8 8-5 4 5 4M16 8l5 4-5 4M14 5l-4 14\"/></svg>";
```

### `strikethrough`

Constant. Import it from `@rathkit/rte-icons`.

The strikethrough icon, an SVG string drawn with `currentColor`.

```ts
export declare const strikethrough = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M16 4H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H7\"/><path d=\"M4 12h16\"/></svg>";
```

### `subscript`

Constant. Import it from `@rathkit/rte-icons`.

The subscript icon, an SVG string drawn with `currentColor`.

```ts
export declare const subscript = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"m4 5 8 8M12 5 4 13\"/><path d=\"M20 21h-4c0-1.5.44-2 1.5-2.5S20 17.33 20 16.2a1.8 1.8 0 0 0-3.6-.5\"/></svg>";
```

### `superscript`

Constant. Import it from `@rathkit/rte-icons`.

The superscript icon, an SVG string drawn with `currentColor`.

```ts
export declare const superscript = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"m4 19 8-8M12 19 4 11\"/><path d=\"M20 12h-4c0-1.5.44-2 1.5-2.5S20 8.33 20 7.2a1.8 1.8 0 0 0-3.6-.5\"/></svg>";
```

### `symbols`

Constant. Import it from `@rathkit/rte-icons`.

The symbols icon, an SVG string drawn with `currentColor`.

```ts
export declare const symbols = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M5 20h4v-2.2A7 7 0 1 1 15 17.8V20h4\"/></svg>";
```

### `table`

Constant. Import it from `@rathkit/rte-icons`.

The table icon, an SVG string drawn with `currentColor`.

```ts
export declare const table = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z\"/><path d=\"M3 10h18M3 15h18M9 4v16\"/></svg>";
```

### `tableLines`

Constant. Import it from `@rathkit/rte-icons`.

The whole table's lines (the "Table lines" menu): an outlined table with rules across it.

```ts
export declare const tableLines = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z\"/><path d=\"M4 9h16M4 15h16\" stroke-width=\"1.250\"/></svg>";
```

### `textColor`

Constant. Import it from `@rathkit/rte-icons`.

The text color icon, an SVG string drawn with `currentColor`.

```ts
export declare const textColor = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"m6 15 6-11 6 11M8.5 11h7\"/><path d=\"M5 20h14\"/></svg>";
```

### `underline`

Constant. Import it from `@rathkit/rte-icons`.

The underline icon, an SVG string drawn with `currentColor`.

```ts
export declare const underline = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M7 4v7a5 5 0 0 0 10 0V4\"/><path d=\"M5 21h14\"/></svg>";
```

### `undo`

Constant. Import it from `@rathkit/rte-icons`.

The undo icon, an SVG string drawn with `currentColor`.

```ts
export declare const undo = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M9 14 4 9l5-5\"/><path d=\"M4 9h10.5a5.5 5.5 0 0 1 0 11H11\"/></svg>";
```

### `unlink`

Constant. Import it from `@rathkit/rte-icons`.

The unlink icon, an SVG string drawn with `currentColor`.

```ts
export declare const unlink = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M10 14a4 4 0 0 0 5.7 0l1-1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1M13.5 6.5l.5-.5a4 4 0 0 1 5.7 5.7l-.5.5\"/><path d=\"m4 4 16 16\"/></svg>";
```
