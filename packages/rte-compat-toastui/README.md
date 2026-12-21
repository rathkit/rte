# @rathkit/rte-compat-toastui

> **Beta.** Not for production yet: the APIs may still change between releases. Published to the `next` tag only.

Moves a page off Toast UI Editor in steps. `compat.mount(host, options)` builds our editor from the settings object the page already passes to Toast UI Editor, and the instance answers Toast UI Editor's methods and events over it, until the page has moved to our own API fully. Written against the Toast UI Editor 3.2.2 documentation.

The API reference for this package, with every export, is at [rathkit.com/docs/rte/api/rte-compat-toastui](https://rathkit.com/docs/rte/api/rte-compat-toastui/).

## Install

```sh
npm install @rathkit/rte-compat-toastui@next @rathkit/rte-compat-core@next @rathkit/rte-core@next @rathkit/rte-element@next @rathkit/rte-headless@next
```

This package has no dependencies of its own. It works with `@rathkit/rte-compat-core`, `@rathkit/rte-core` and `@rathkit/rte-element` (peer dependencies, all optional so that npm installs nothing you did not ask for), so install the ones you use alongside it.

## Example

```js
import "@rathkit/rte-element/define";
import { compat } from "@rathkit/rte-compat-toastui";

// What the page gave the editor's constructor.
const toast = compat.mount(document.getElementById("editor"), {
  initialValue: "# Hello",
  placeholder: "Write here",
  events: { change: () => console.log("changed") },
});

toast.setMarkdown("## Two");
console.log(toast.getMarkdown(), toast.getHTML());
```

## What it covers

Every setting, method and event in the Toast UI Editor 3.2.2 documentation has a row in the `coverage` property: its name, whether it is `mapped`, `approximated`, `ignored` or `refused`, and a note on what it comes to. A test fails when the table and the documented names differ.

- **Options:** `initialValue` (markdown of the usual blocks and inline formats), `placeholder`, `autofocus`, `toolbarItems` (as a layout, group by group) and the `events` handlers work. Plugins, custom renderers, the sanitizer hook and widgets are refused: they are written against Toast UI's own objects. Size, preview and mode options are accepted with no effect: there is one visual mode and no preview.
- **Methods:** `getMarkdown`, `setMarkdown`, `getHTML`, `setHTML`, `insertText`, `replaceSelection`, `exec` (formats, rules, quotes, code blocks, lists, indent, headings, links, images), `focus`, `blur`, `hide`, `show`, `reset`, `destroy` and the mode checks work. The markdown is converted for the usual blocks and inline formats. Calls counted in markdown positions, and the command, hook and widget registrations, are refused.
- **Events:** `load`, `change`, `caretChange`, `focus` and `blur` follow our events. Key events are refused: listen on the instance's `element`.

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
