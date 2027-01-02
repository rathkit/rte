# @rathkit/rte-vue

> **Beta.** Not for production yet: the APIs may still change between releases.

The editor for Vue: a component and composables. A ref changes only when the value it holds does.

## Install

```sh
npm install @rathkit/rte-vue@next @rathkit/rte-core@next @rathkit/rte-headless@next
```

## Example

```vue
<script setup>
import { shallowRef } from "vue";
import { RteEditor, useCommand } from "@rathkit/rte-vue";

const editor = shallowRef();
const bold = useCommand(editor, "format.bold");
</script>

<template>
  <button :aria-pressed="bold.active" @click="editor?.commands.run('format.bold')">Bold</button>
  <RteEditor label="Body" default-value="<p>Hello</p>" @ready="(e) => (editor = e)" @change="(html) => console.log(html)" />
</template>
```

## Using with a coding agent

- `vue` comes from your project.
- `RteEditor` requires `label`. `default-value` is the starting HTML; to replace the document later, call `setHtml` on the editor given by `@ready`.
- `@change` receives the HTML. `read-only` and `disabled` can change at any time.
- `useCommand(editor, name)` takes a ref holding the editor; run it with `editor.value?.commands.run(name, argument)`.
- Use only the names found here, in the reference or in the installed package: this is a beta, and names may change.

## More

[Vue guide](https://rathkit.com/docs/rte/vue/) · [API reference](https://rathkit.com/docs/rte/api/rte-vue/) · [Commands](https://rathkit.com/docs/rte/api/commands/) · [Events](https://rathkit.com/docs/rte/api/events/)

[What is tested](https://rathkit.com/docs/rte/support/) · [Changelog](https://github.com/rathkit/rte/blob/v0.8.0-beta.2/CHANGELOG.md) · [Verify a release](https://rathkit.com/docs/verify/) · [Source and issues](https://github.com/rathkit/rte) · [Apache-2.0](LICENSE)
