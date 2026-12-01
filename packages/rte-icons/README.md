# @rathkit/rte-icons

> **Beta.** Not for production yet: the APIs may still change between releases. Published to the `next` tag only.

The icon set the interface uses, one SVG string each, 24 by 24, drawn in the current text color.

## Install

```sh
npm install @rathkit/rte-icons@next
```

No dependencies, and nothing runs when it is installed.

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

What an agent needs to use this package without reading its compiled code.

- This package is icons as SVG strings; it has no editor.
- Import an icon by name, or `defaultIcons` for all of them by the names interface items use. Give a button that shows only an icon an `aria-label`.

This is a beta: names and behavior may change between releases, and the plugin API is not frozen. Use only the names found here or in the installed package. Reference for this version: [UI.md](https://github.com/rathkit/rte/blob/v0.3.0-beta.1/docs/UI.md).

## More

Documentation: <https://rathkit.com>. Source and issues: <https://github.com/rathkit/rte>. What is checked: [SUPPORT.md](https://github.com/rathkit/rte/blob/v0.3.0-beta.1/docs/SUPPORT.md). Changes: [CHANGELOG.md](https://github.com/rathkit/rte/blob/v0.3.0-beta.1/CHANGELOG.md). How a release is verified: [VERIFY.md](https://github.com/rathkit/rte/blob/v0.3.0-beta.1/docs/VERIFY.md).

## License

[Apache-2.0](LICENSE)
