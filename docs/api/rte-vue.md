---
title: "@rathkit/rte-vue"
description: "The editor for Vue: a component and composables over the headless layer, with no editor or accessibility logic of its own."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

`@rathkit/rte-vue` 0.7.0-beta.2

The editor for Vue: a component and composables over the headless layer, with no editor or accessibility logic of its own.

## Example

This is the example in the package README, built and run as written by the checks in `docs/SUPPORT.md`.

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

## `@rathkit/rte-vue`

### `RteEditor`

Constant. Import it from `@rathkit/rte-vue`.

The editor as a component.

```ts
export declare const RteEditor: unknown;
```

### `RteOptions`

Type. Import it from `@rathkit/rte-vue`.

The editor's options for this wrapper: those of `createEditor` without `element`, `html`, `readOnly` and `disabled`, which are props.

```ts
export type RteOptions = Omit<StandardOptions, "element" | "html" | "readOnly" | "disabled">;
```

### `useCommand`

Function. Import it from `@rathkit/rte-vue`.

One command's state: whether it can run, whether it is on, its value. Off and disabled until the editor exists.

```ts
export declare function useCommand(editor: MaybeRef<HeadlessEditor | undefined>, name: string): Readonly<Ref<CommandState>>;
```

### `useSelector`

Function. Import it from `@rathkit/rte-vue`.

One value worked out from the editor state. The ref changes, and anything reading it re-runs, only when that value changes.

```ts
export declare function useSelector<T>(editor: MaybeRef<HeadlessEditor | undefined>, selector: (snapshot: EditorSnapshot) => T, equals?: (a: T, b: T) => boolean): Readonly<Ref<T | undefined>>;
```

### `useStore`

Function. Import it from `@rathkit/rte-vue`.

Follows a store with a ref. The editor may be given as a ref that fills in later; the ref follows whichever editor is current.

```ts
export declare function useStore<T, E extends HeadlessEditor | undefined>(editor: MaybeRef<E>, make: (editor: HeadlessEditor) => ExternalStore<T>, empty: T): Readonly<Ref<T>>;
```
