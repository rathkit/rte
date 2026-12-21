# @rathkit/rte-themes

> **Beta.** Not for production yet: the APIs may still change between releases. Published to the `next` tag only.

Preset themes (light, dark, auto, high contrast) and a density setting, as CSS files of `--rte-*` custom properties, with tests that every pair of colors meets its contrast ratio.

The API reference for this package, with every export, is at [rathkit.com/docs/rte/api/rte-themes](https://rathkit.com/docs/rte/api/rte-themes/).

## Install

```sh
npm install @rathkit/rte-themes@next
```

No dependencies, and nothing runs when it is installed.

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

The other presets are `light.css`, `auto.css` (follows the system's dark setting) and `high-contrast.css`, with `density.css` for compact and comfortable spacing; the token names are also exported from the package entry point (`TOKENS`).

## Using with a coding agent

- This package is stylesheets and token names; it has no editor. Use it with `@rathkit/rte-ui`.
- Import one of `light.css`, `dark.css`, `auto.css` or `high-contrast.css`, and name the same theme in `style.theme`; `density.css` is for the spacing options.

This is a beta: names and behavior may change between releases, and the plugin API is not frozen. Use only the names found here or in the installed package. Reference for this version: [UI.md](https://github.com/rathkit/rte/blob/v0.7.0-beta.2/docs/UI.md).

## More

Documentation: <https://rathkit.com>. Source and issues: <https://github.com/rathkit/rte>. What is checked: [SUPPORT.md](https://github.com/rathkit/rte/blob/v0.7.0-beta.2/docs/SUPPORT.md). Changes: [CHANGELOG.md](https://github.com/rathkit/rte/blob/v0.7.0-beta.2/CHANGELOG.md). How a release is verified: [VERIFY.md](https://github.com/rathkit/rte/blob/v0.7.0-beta.2/docs/VERIFY.md).

## License

[Apache-2.0](LICENSE)
