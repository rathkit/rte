---
title: "@rathkit/rte-react"
description: "The editor for React: a component and hooks over the headless layer, with no editor or accessibility logic of its own."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

`@rathkit/rte-react` 0.7.0-beta.2

The editor for React: a component and hooks over the headless layer, with no editor or accessibility logic of its own.

## Example

This is the example in the package README, built and run as written by the checks in `docs/SUPPORT.md`.

```jsx
import { RteEditor, useCommand } from "@rathkit/rte-react";
import { useState } from "react";

function Bold({ editor }) {
  const bold = useCommand(editor, "format.bold");
  return <button aria-pressed={bold.active} onClick={() => editor.commands.run("format.bold")}>Bold</button>;
}

export function Field() {
  const [editor, setEditor] = useState();
  return (
    <>
      <Bold editor={editor} />
      <RteEditor label="Body" defaultValue="<p>Hello</p>" onReady={setEditor} onChange={(html) => console.log(html)} />
    </>
  );
}
```

## `@rathkit/rte-react`

### `RteEditor`

Function. Import it from `@rathkit/rte-react`.

The editing surface as a component.

```ts
export declare function RteEditor(props: RteEditorProps): unknown;
```

### `RteEditorProps`

Interface. Import it from `@rathkit/rte-react`.

What the `RteEditor` component takes: the editor's options, the starting HTML, whether it is read-only or disabled, a label, and
the callbacks.

```ts
export interface RteEditorProps extends RteOptions {
    /** The starting HTML. Later changes to this prop are ignored: call `editor.setHtml` to replace the document. */
    defaultValue?: string;
    /** No edits; the editor can still be focused, selected in and copied from. Live. */
    readOnly?: boolean;
    /** Read-only, and not focusable or in the tab order. Live. */
    disabled?: boolean;
    /** The name screen readers announce for the editing surface. Required: an unnamed editor is an accessibility fault. */
    label: string;
    className?: string;
    /** Called with the HTML after each change that alters it. */
    onChange?: (html: string) => void;
    /** Called once the editor exists, with the editor to run commands on and subscribe to. */
    onReady?: (editor: Editor) => void;
    /** Called when the editor gains the focus. */
    onFocus?: (editor: Editor) => void;
    /** Called when the editor loses the focus. */
    onBlur?: (editor: Editor) => void;
    /** Called when the selection moves or changes. */
    onSelection?: (selection: Selection) => void;
}
```

### `RteOptions`

Type. Import it from `@rathkit/rte-react`.

The editor's options for this wrapper: those of `createEditor` without `element`, `html`, `readOnly` and `disabled`, which are props.

```ts
export type RteOptions = Omit<StandardOptions, "element" | "html" | "readOnly" | "disabled">;
```

### `useCommand`

Function. Import it from `@rathkit/rte-react`.

One command's state: whether it can run, whether it is on, its value. Before the editor exists it is off and disabled.

```ts
export declare function useCommand(editor: HeadlessEditor | undefined, name: string): CommandState;
```

### `useRteEditor`

Function. Import it from `@rathkit/rte-react`.

The hook behind `RteEditor`, for those who draw their own surface: give `ref` to one element.

```ts
export declare function useRteEditor(props: Omit<RteEditorProps, "label" | "className">): {
    ref: (element: HTMLElement | null) => void;
    editor: Editor | undefined;
};
```

### `useSelector`

Function. Import it from `@rathkit/rte-react`.

One value worked out from the editor state, such as a word count. The component re-renders only when that value changes. Give a
stable `selector` (declare it outside the component or wrap it in `useCallback`), or the store is rebuilt on every render.

```ts
export declare function useSelector<T>(editor: HeadlessEditor | undefined, selector: (snapshot: EditorSnapshot) => T, equals?: (a: T, b: T) => boolean): T | undefined;
```

### `useStore`

Function. Import it from `@rathkit/rte-react`.

Reads an external store (any of `commandStore`, `selectStore`, `snapshotStore`) as React state.

```ts
export declare function useStore<T>(store: ExternalStore<T>): T;
```
