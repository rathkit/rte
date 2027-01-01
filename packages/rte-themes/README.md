# @rathkit/rte-themes

> **Beta.** Not for production yet: the APIs may still change between releases.

Themes for the interface (light, dark, auto and high contrast) and a spacing setting, as CSS files of `--rte-*` custom properties. Tests hold every pair of colors to its contrast ratio.

## Install

```sh
npm install @rathkit/rte-themes@next
```

## Example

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

## Using with a coding agent

- This package has no editor, only style sheets and token names (`TOKENS`). Use it with `@rathkit/rte-ui`.
- Import one of `light.css`, `dark.css`, `auto.css` (follows the system) or `high-contrast.css`, and name the same theme in `style.theme`. Add `density.css` for compact or comfortable spacing.
- Use only the names found here, in the reference or in the installed package: this is a beta, and names may change.

## More

[Theming](https://rathkit.com/docs/rte/recipes/theming/) · [API reference](https://rathkit.com/docs/rte/api/rte-themes/) · [Style tokens](https://rathkit.com/docs/rte/api/tokens/)

[What is tested](https://rathkit.com/docs/rte/support/) · [Changelog](https://github.com/rathkit/rte/blob/v0.8.0-beta.1/CHANGELOG.md) · [Verify a release](https://rathkit.com/docs/verify/) · [Source and issues](https://github.com/rathkit/rte) · [Apache-2.0](LICENSE)
