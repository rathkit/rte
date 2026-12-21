# @rathkit/rte-compat-trix

> **Beta.** Not for production yet: the APIs may still change between releases. Published to the `next` tag only.

Moves a page off Trix in steps. `compat.mount(host, options)` builds our editor from the settings object the page already passes to Trix, and the instance answers Trix's methods and events over it, until the page has moved to our own API fully. Written against the Trix 2.1.21 documentation.

The API reference for this package, with every export, is at [rathkit.com/docs/rte/api/rte-compat-trix](https://rathkit.com/docs/rte/api/rte-compat-trix/).

## Install

```sh
npm install @rathkit/rte-compat-trix@next @rathkit/rte-compat-core@next @rathkit/rte-core@next @rathkit/rte-element@next @rathkit/rte-headless@next
```

This package has no dependencies of its own. It works with `@rathkit/rte-compat-core`, `@rathkit/rte-core` and `@rathkit/rte-element` (peer dependencies, all optional so that npm installs nothing you did not ask for), so install the ones you use alongside it.

## Example

```js
import "@rathkit/rte-element/define";
import { compat } from "@rathkit/rte-compat-trix";

// What the page set on `<trix-editor>`: its attributes and properties.
const trix = compat.mount(document.getElementById("editor"), { placeholder: "Write here", autofocus: true });

trix.on("trix-change", () => console.log("changed"));
trix.insertString("Hello");
trix.activateAttribute("bold");
```

## What it covers

Every setting, method and event in the Trix 2.1.21 documentation has a row in the `coverage` property: its name, whether it is `mapped`, `approximated`, `ignored` or `refused`, and a note on what it comes to. A test fails when the table and the documented names differ.

- **Attributes and properties:** `placeholder`, `autofocus`, `disabled`, `value`, `name` and `aria-label` are the same. A custom toolbar, custom text and block attributes, the render hook and the sanitizer settings are refused: they are written against Trix's own objects.
- **Methods:** call them on the instance as on the editor object. `insertString`, `insertLineBreak`, `undo`, `redo`, `increaseNestingLevel`, `decreaseNestingLevel`, `activateAttribute` and `deactivateAttribute` work for bold, italic, strike, links, headings, quotes, code and lists. Anything counted in character positions, and the document objects, are refused with what to use instead.
- **Events:** `trix-initialize`, `trix-change`, `trix-focus`, `trix-blur` and `trix-selection-change` follow our events. Paste and attachment events are refused: files go through the upload tab of the interface.

`mount(host, options, { strict: true })` throws on anything refused or unknown, so a migration can be run until nothing is. The instance's `element` is our `<rte-editor>`, and `whenReady()` gives the editor for the day the page uses our commands.

## Using with a coding agent

- Install the line above, and import `@rathkit/rte-element/define` once (and `@rathkit/rte-ui/element/define` for the styled interface, which wraps the editor when defined).
- `compat.mount(host, options)` replaces what is in `host` with the editor; with no content in the options, the host's own HTML is the starting content.
- Use the `coverage` property to list what is supported, and `compat.plan(options)` to see what a settings object comes to without building anything.

This is a beta: names and behavior may change between releases. Use only the names found here or in the installed package.

## More

Documentation: <https://rathkit.com>. Source and issues: <https://github.com/rathkit/rte>.

## License

[Apache-2.0](LICENSE)
