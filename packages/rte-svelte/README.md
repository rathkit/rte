# @rathkit/rte-svelte

> **Beta.** Not for production yet: the APIs may still change between releases.

The editor for Svelte: an action and stores. It needs nothing from Svelte itself.

## Install

```sh
npm install @rathkit/rte-svelte@next @rathkit/rte-core@next @rathkit/rte-headless@next
```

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

- Put `use:rteEditor` on an element that has an `aria-label`. Its options are `html`, `readOnly`, `disabled`, `onChange` (receives the HTML) and `onReady` (receives the editor).
- To replace the document later, call `editor.setHtml`.
- `command(editor, name)` is a store of the command's state; run it with `editor.commands.run(name, argument)`.
- Use only the names found here, in the reference or in the installed package: this is a beta, and names may change.

## More

[Svelte guide](https://rathkit.com/docs/rte/svelte/) · [API reference](https://rathkit.com/docs/rte/api/rte-svelte/) · [Commands](https://rathkit.com/docs/rte/api/commands/) · [Events](https://rathkit.com/docs/rte/api/events/)

[What is tested](https://rathkit.com/docs/rte/support/) · [Changelog](https://github.com/rathkit/rte/blob/v0.8.0-beta.2/CHANGELOG.md) · [Verify a release](https://rathkit.com/docs/verify/) · [Source and issues](https://github.com/rathkit/rte) · [Apache-2.0](LICENSE)
