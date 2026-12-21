# @rathkit/rte-compat-tiptap

> **Beta.** Not for production yet: the APIs may still change between releases. Published to the `next` tag only.

Moves a page off Tiptap in steps. `compat.mount(host, options)` builds our editor from the settings object the page already passes to Tiptap, and the instance answers Tiptap's methods and events over it, until the page has moved to our own API fully. Written against the Tiptap v3-era documentation.

The API reference for this package, with every export, is at [rathkit.com/docs/rte/api/rte-compat-tiptap](https://rathkit.com/docs/rte/api/rte-compat-tiptap/).

## Install

```sh
npm install @rathkit/rte-compat-tiptap@next @rathkit/rte-compat-core@next @rathkit/rte-core@next @rathkit/rte-element@next @rathkit/rte-headless@next
```

This package has no dependencies of its own. It works with `@rathkit/rte-compat-core`, `@rathkit/rte-core` and `@rathkit/rte-element` (peer dependencies, all optional so that npm installs nothing you did not ask for), so install the ones you use alongside it.

## Example

```js
import "@rathkit/rte-element/define";
import { compat } from "@rathkit/rte-compat-tiptap";

// What the page passed to `new Editor(options)`.
const editor = compat.mount(document.getElementById("editor"), {
  content: "<p>Hello</p>",
  autofocus: true,
  onUpdate: () => console.log("changed"),
});

editor.chain().focus().toggleBold().run();
console.log(editor.getHTML());
```

## What it covers

Every setting, method and event in the Tiptap v3-era documentation has a row in the `coverage` property: its name, whether it is `mapped`, `approximated`, `ignored` or `refused`, and a note on what it comes to. A test fails when the table and the documented names differ.

- **Options:** `content` (as an HTML string), `editable`, `autofocus` and the `onCreate`, `onUpdate`, `onSelectionUpdate`, `onFocus` and `onBlur` callbacks are the same. The extensions list is not read: the formats of the starter kit are built in. Options that pass straight to ProseMirror are refused.
- **Methods:** `getHTML`, `getText`, `destroy`, `setEditable`, `isActive`, `chain`, `can` and the command namespace work, with the commands for bold, italic, strike, code, underline, links, headings, quotes, lists, code blocks, rules, alignment, history, content and focus. The property-style members (editable, empty, focused, destroyed) are called as functions. Anything on ProseMirror's document, plugins or node and mark types is refused with what to use instead.
- **Events:** `create`, `update`, `selectionUpdate`, `focus` and `blur` follow our events, and the argument carries the editor element. Transaction, paste, drop and delete events are refused.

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
