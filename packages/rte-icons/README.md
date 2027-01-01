# @rathkit/rte-icons

> **Beta.** Not for production yet: the APIs may still change between releases.

The icons the interface uses: one SVG string each, 24 by 24, in the current text color.

## Install

```sh
npm install @rathkit/rte-icons@next
```

## Example

```js
import { bold, defaultIcons } from "@rathkit/rte-icons";

const button = document.createElement("button");
button.setAttribute("aria-label", "Bold");
button.innerHTML = bold;                      // one icon, so a bundler keeps only what you import
document.body.append(button);

console.log(Object.keys(defaultIcons).length, "icons by the names interface items use");
```

## Using with a coding agent

- This package has no editor, only SVG strings.
- Import an icon by name, or `defaultIcons` for all of them by the names interface items use. A button that shows only an icon needs an `aria-label`.
- Use only the names found here, in the reference or in the installed package: this is a beta, and names may change.

## More

[Theming](https://rathkit.com/docs/rte/recipes/theming/) · [API reference](https://rathkit.com/docs/rte/api/rte-icons/) · [Interface guide](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/docs/UI.md)

[What is tested](https://rathkit.com/docs/rte/support/) · [Changelog](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/CHANGELOG.md) · [Verify a release](https://rathkit.com/docs/verify/) · [Source and issues](https://github.com/rathkit/rte) · [Apache-2.0](LICENSE)
