# @rathkit/rte-react

> **Beta.** Not for production yet: the APIs may still change between releases.

The editor for React: a component and hooks. A component renders again only when the value it reads changes.

## Install

```sh
npm install @rathkit/rte-react@next @rathkit/rte-core@next @rathkit/rte-headless@next
```

## Example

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

## Using with a coding agent

- `react` comes from your project.
- `RteEditor` requires `label`. `defaultValue` is read once; to replace the document later, call `setHtml` on the editor given to `onReady`.
- `onChange` receives the HTML. `readOnly` and `disabled` can change at any time.
- `useCommand(editor, name)` gives `enabled`, `active` and `value`; run it with `editor.commands.run(name, argument)`. The editor is `undefined` until ready.
- Use only the names found here, in the reference or in the installed package: this is a beta, and names may change.

## More

[React guide](https://rathkit.com/docs/rte/react/) · [API reference](https://rathkit.com/docs/rte/api/rte-react/) · [Commands](https://rathkit.com/docs/rte/api/commands/) · [Events](https://rathkit.com/docs/rte/api/events/)

[What is tested](https://rathkit.com/docs/rte/support/) · [Changelog](https://github.com/rathkit/rte/blob/v0.8.0-beta.2/CHANGELOG.md) · [Verify a release](https://rathkit.com/docs/verify/) · [Source and issues](https://github.com/rathkit/rte) · [Apache-2.0](LICENSE)
