# @rathkit/rte-compat-editorjs

> **Beta.** Not for production yet: the APIs may still change between releases. Published to the `next` tag only.

Moves a page off Editor.js in steps. `compat.mount(host, options)` builds our editor from the settings object the page already passes to Editor.js, and the instance answers Editor.js's methods and events over it, until the page has moved to our own API fully. Written against the Editor.js 2.8 documentation.

The API reference for this package, with every export, is at [rathkit.com/docs/rte/api/rte-compat-editorjs](https://rathkit.com/docs/rte/api/rte-compat-editorjs/).

## Install

```sh
npm install @rathkit/rte-compat-editorjs@next @rathkit/rte-compat-core@next @rathkit/rte-core@next @rathkit/rte-element@next @rathkit/rte-headless@next
```

This package has no dependencies of its own. It works with `@rathkit/rte-compat-core`, `@rathkit/rte-core` and `@rathkit/rte-element` (peer dependencies, all optional so that npm installs nothing you did not ask for), so install the ones you use alongside it.

## Example

```js
import "@rathkit/rte-element/define";
import { compat } from "@rathkit/rte-compat-editorjs";

// What the page gave the editor's constructor; the host is the holder.
const editor = compat.mount(document.getElementById("editor"), {
  data: { blocks: [{ type: "paragraph", data: { text: "Hello" } }] },
  placeholder: "Write here",
  onChange: async (api) => console.log(await api.saver.save()),
});

const output = await editor.save();
console.log(output.blocks);
```

## What it covers

Every setting, method and event in the Editor.js 2.8 documentation has a row in the `coverage` property: its name, whether it is `mapped`, `approximated`, `ignored` or `refused`, and a note on what it comes to. A test fails when the table and the documented names differ.

- **Options:** `data` (paragraphs, headings, lists, quotes, code, delimiters and images), `placeholder`, `autofocus`, `readOnly`, `onReady` and `onChange` work. The tools map is accepted with no effect: the formats are built in, and a tool class is not loaded.
- **Methods:** `save`, `render`, `clear`, `focus`, `destroy`, `isReady`, the block count, adding a block, the focus call of the caret module and the read-only toggle work. The output has paragraphs, headings, one-level lists, quotes, code, delimiters and images. Calls that address a block by index or id, or the caret by block, are refused.
- **Callbacks:** the ready and change callbacks follow our events; the change callback receives an object that can save and an event of the type Changed.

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
