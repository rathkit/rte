# @rathkit/rte-compat-lexical

> **Beta.** Not for production yet: the APIs may still change between releases. Published to the `next` tag only.

Moves a page off Lexical in steps. `compat.mount(host, options)` builds our editor from the settings object the page already passes to Lexical, and the instance answers Lexical's methods and events over it, until the page has moved to our own API fully. Written against the Lexical documentation of 2026-12 documentation.

The API reference for this package, with every export, is at [rathkit.com/docs/rte/api/rte-compat-lexical](https://rathkit.com/docs/rte/api/rte-compat-lexical/).

## Install

```sh
npm install @rathkit/rte-compat-lexical@next @rathkit/rte-compat-core@next @rathkit/rte-core@next @rathkit/rte-element@next @rathkit/rte-headless@next
```

This package has no dependencies of its own. It works with `@rathkit/rte-compat-core`, `@rathkit/rte-core` and `@rathkit/rte-element` (peer dependencies, all optional so that npm installs nothing you did not ask for), so install the ones you use alongside it.

## Example

```js
import "@rathkit/rte-element/define";
import { compat } from "@rathkit/rte-compat-lexical";

// What the page gave `createEditor` and the composer.
const lexical = compat.mount(document.getElementById("editor"), {
  namespace: "notes",
  editable: true,
  placeholder: "Write here",
});

lexical.registerUpdateListener(() => console.log("changed"));
lexical.dispatchCommand({ type: "FORMAT_TEXT_COMMAND" }, "bold");
```

## What it covers

Every setting, method and event in the Lexical documentation of 2026-12 documentation has a row in the `coverage` property: its name, whether it is `mapped`, `approximated`, `ignored` or `refused`, and a note on what it comes to. A test fails when the table and the documented names differ.

- **Configuration:** `editable`, `placeholder`, the character limit and the autofocus and change props are the same or close. Node classes, the initial editor state and the HTML and DOM configuration are refused: they are Lexical's own objects. The documentation read has gaps (the editor class page could not be read, and the composer and some plugin pages were not reached), so the table lists what the concept pages and the module summary name.
- **Methods:** `focus`, `blur`, `setEditable`, `isEditable`, `getRootElement`, `dispatchCommand` (text formats, indent, outdent, lists, rule, link, undo, redo, clear, select all) and the update, text and editable listener registrations work. Anything that reads or builds Lexical's node tree or editor state is refused: read the HTML from the element's value.
- **Events:** the update and text listeners are sent after each edit; the update listener's argument carries the text, not Lexical's editor state.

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
