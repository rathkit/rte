# @rathkit/rte-compat-plate

> **Beta.** Not for production yet: the APIs may still change between releases. Published to the `next` tag only.

Moves a page off Plate in steps. `compat.mount(host, options)` builds our editor from the settings object the page already passes to Plate, and the instance answers Plate's methods and events over it, until the page has moved to our own API fully. Written against the Plate documentation of 2026-12 (partial) documentation.

The API reference for this package, with every export, is at [rathkit.com/docs/rte/api/rte-compat-plate](https://rathkit.com/docs/rte/api/rte-compat-plate/).

## Install

```sh
npm install @rathkit/rte-compat-plate@next @rathkit/rte-compat-core@next @rathkit/rte-core@next @rathkit/rte-element@next @rathkit/rte-headless@next
```

This package has no dependencies of its own. It works with `@rathkit/rte-compat-core`, `@rathkit/rte-core` and `@rathkit/rte-element` (peer dependencies, all optional so that npm installs nothing you did not ask for), so install the ones you use alongside it.

## Example

```js
import "@rathkit/rte-element/define";
import { compat } from "@rathkit/rte-compat-plate";

// What the page gave the editor and the content component.
const plate = compat.mount(document.getElementById("editor"), {
  value: [{ type: "p", children: [{ text: "Hello" }] }],
  placeholder: "Write here",
  onChange: ({ value }) => console.log(value),
});

plate.tf.toggleMark("bold");
console.log(plate.api.string());
```

## What it covers

Every setting, method and event in the Plate documentation (the stable 53 line and the 54 beta line, partial) has a row in the `coverage` property: its name, whether it is `mapped`, `approximated`, `ignored` or `refused`, and a note on what it comes to. A test fails when the table and the documented names differ.

- **Options:** `value` (an HTML string, or nodes: paragraphs, headings, quotes, lists, links and code with the usual marks), `readOnly`, `disabled`, `placeholder`, `maxLength`, `autoSelect` and the `onReady`, `onChange`, `onValueChange` and `onSelectionChange` callbacks work. Plugins, rendering hooks, handlers and overrides are refused: they are written against Plate's own plugin system. The list is partial: the names come from the core API, component and editor-method pages of the 53 line and of the 54 beta line (whose editor methods are grouped as read, update, can and api), and the plugin configuration of each feature is not listed.
- **Methods:** call the transforms and queries on the instance: toggling a mark, inserting text or a break, setting or resetting the value, inserting a link, the emptiness and text queries and the mark query work. Calls on Plate's nodes and locations, and its markdown conversions, are refused.
- **Events:** the change callbacks receive a value of one paragraph per line, with no marks or elements rebuilt; the selection callback receives null.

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
