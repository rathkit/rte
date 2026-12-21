# @rathkit/rte-svelte

> **Beta.** Not for production yet: the APIs may still change between releases. Published to the `next` tag only.

The editor for Svelte: stores and an action over the headless layer. Svelte's store contract is a plain shape, so this package needs nothing from Svelte itself.

The API reference for this package, with every export, is at [rathkit.com/docs/rte/api/rte-svelte](https://rathkit.com/docs/rte/api/rte-svelte/).

## Install

```sh
npm install @rathkit/rte-svelte@next @rathkit/rte-core@next @rathkit/rte-headless@next
```

This package has no dependencies of its own. It works with `@rathkit/rte-core`, `@rathkit/rte-headless` (peer dependencies, all optional so that npm installs nothing you did not ask for), so install the ones you use alongside it.

## Example

```svelte
<script>
  import { rteEditor, command } from "@rathkit/rte-svelte";
  let editor;
  $: bold = editor && command(editor, "format.bold");
</script>

<button aria-pressed={$bold?.active} on:click={() => editor.commands.run("format.bold")}>Bold</button>
<div aria-label="Body" use:rteEditor={{ html: "<p>Hello</p>", onReady: (e) => (editor = e), onChange: (html) => console.log(html) }}></div>
```

## Using with a coding agent

- Install the three packages in the line above. Start from the example above: `use:rteEditor` on an element that has an `aria-label`.
- The action's options are `html`, `readOnly`, `disabled`, `onChange` (receives the HTML) and `onReady` (receives the editor).
- To replace the document later, call `editor.setHtml`. `command(editor, name)` is a store of the command's state; run it with `editor.commands.run(name, argument)`.

This is a beta: names and behavior may change between releases, and the plugin API is not frozen. Use only the names found here or in the installed package. Reference for this version: [COMMANDS.md](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/docs/COMMANDS.md), [EVENTS.md](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/docs/EVENTS.md).

## More

Documentation: <https://rathkit.com>. Source and issues: <https://github.com/rathkit/rte>. What is checked: [SUPPORT.md](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/docs/SUPPORT.md). Changes: [CHANGELOG.md](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/CHANGELOG.md). How a release is verified: [VERIFY.md](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/docs/VERIFY.md).

## License

[Apache-2.0](LICENSE)
