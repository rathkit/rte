# @rathkit/rte-compat-froala

> **Beta.** Not for production yet: the APIs may still change between releases. Published to the `next` tag only.

Moves a page off Froala Editor in steps. `compat.mount(host, options)` builds our editor from the settings object the page already passes to Froala Editor, and the instance answers Froala Editor's methods and events over it, until the page has moved to our own API fully. Written against the Froala Editor 5.6 documentation.

The API reference for this package, with every export, is at [rathkit.com/docs/rte/api/rte-compat-froala](https://rathkit.com/docs/rte/api/rte-compat-froala/).

## Install

```sh
npm install @rathkit/rte-compat-froala@next @rathkit/rte-compat-core@next @rathkit/rte-core@next @rathkit/rte-element@next @rathkit/rte-headless@next
```

This package has no dependencies of its own. It works with `@rathkit/rte-compat-core`, `@rathkit/rte-core` and `@rathkit/rte-element` (peer dependencies, all optional so that npm installs nothing you did not ask for), so install the ones you use alongside it.

## Example

```js
import "@rathkit/rte-element/define";
import { compat } from "@rathkit/rte-compat-froala";

// What the page gave the editor.
const froala = compat.mount(document.getElementById("editor"), {
  placeholderText: "Write here",
  toolbarButtons: ["undo", "redo", "|", "bold", "italic", "|", "insertLink"],
  events: { contentChanged: () => console.log("changed") },
});

froala.html.set("<p>Hello</p>");
console.log(froala.html.get());
```

## What it covers

Every setting, method and event in the Froala Editor 5.6 documentation has a row in the `coverage` property: its name, whether it is `mapped`, `approximated`, `ignored` or `refused`, and a note on what it comes to. A test fails when the table and the documented names differ.

- **Options:** `placeholderText`, `toolbarButtons` (as a layout, group by group, as a list or as groups), `toolbarInline`, `toolbarSticky`, `autofocus`, `spellcheck`, `charCounterMax` and the `events` handlers work. The lists of allowed tags, attributes and styles are refused: what the content keeps is set through the content policy. Features that need Froala's own plugins or services are refused; size, placement, upload and button-list options are accepted with no effect. The documentation read has gaps in places (parts of each page came from a summary, and the commands page was not found).
- **Methods:** call them by module, as `froala.html.get()`. The html get and set, the formatting commands, history, indent, rules, link, image by address, list, paragraph format, alignment, colors, the editable switches, focus and destroy, and the counters work. Calls on Froala's nodes, markers, popups and plugin objects are refused or ignored.
- **Events:** `initialized`, `contentChanged`, `focus`, `blur` and `input` follow our events. Browser events are refused: listen on the instance's `element`.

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
