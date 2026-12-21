# @rathkit/rte-compat-prosemirror

> **Beta.** Not for production yet: the APIs may still change between releases. Published to the `next` tag only.

Moves a page off ProseMirror in steps. `compat.mount(host, options)` builds our editor from the settings object the page already passes to ProseMirror, and the instance answers ProseMirror's methods and events over it, until the page has moved to our own API fully. Written against the ProseMirror reference manual of 2026-12 documentation.

The API reference for this package, with every export, is at [rathkit.com/docs/rte/api/rte-compat-prosemirror](https://rathkit.com/docs/rte/api/rte-compat-prosemirror/).

## Install

```sh
npm install @rathkit/rte-compat-prosemirror@next @rathkit/rte-compat-core@next @rathkit/rte-core@next @rathkit/rte-element@next @rathkit/rte-headless@next
```

This package has no dependencies of its own. It works with `@rathkit/rte-compat-core`, `@rathkit/rte-core` and `@rathkit/rte-element` (peer dependencies, all optional so that npm installs nothing you did not ask for), so install the ones you use alongside it.

## Example

```js
import "@rathkit/rte-element/define";
import { compat } from "@rathkit/rte-compat-prosemirror";

// What the page gave the editor view; a command is a function of the state and a dispatch function.
const view = compat.mount(document.getElementById("editor"), { editable: () => true });

const toggleStrong = view.toggleMark({ name: "strong" });
toggleStrong({}, () => undefined);
view.view.focus();
```

## What it covers

Every setting, method and event in the ProseMirror reference manual of 2026-12 documentation has a row in the `coverage` property: its name, whether it is `mapped`, `approximated`, `ignored` or `refused`, and a note on what it comes to. A test fails when the table and the documented names differ.

- **Props:** the text of the state's document is the starting content, and `editable` works. Key, mouse, paste and drop handlers, transaction dispatch, node and mark views, decorations and clipboard hooks are refused: they work on ProseMirror's own state and transactions. Other props are accepted with no effect.
- **Members and commands:** the view's `focus`, `hasFocus` and `destroy`, and the commands `toggleMark`, `setBlockType`, `wrapIn`, `wrapInList`, `liftListItem`, `sinkListItem`, `lift`, `undo`, `redo` and `selectAll` work for the usual mark and node names. A command runs only when it is given a dispatch function. State, transaction, position and DOM-mapping members and the other commands are refused with what to use instead.
- **Events:** the view has none; listen on the instance's `element`.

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
