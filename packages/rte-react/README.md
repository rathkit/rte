# @rathkit/rte-react

> **Beta.** Not for production yet: the APIs may still change between releases. Published to the `next` tag only.

The editor for React: a component and hooks over the headless layer. A component re-renders only when the value it reads changes. No editor or accessibility logic lives here.

The API reference for this package, with every export, is at [rathkit.com/docs/rte/api/rte-react](https://rathkit.com/docs/rte/api/rte-react/).

## Install

```sh
npm install @rathkit/rte-react@next @rathkit/rte-core@next @rathkit/rte-headless@next
```

This package has no dependencies of its own. It works with `@rathkit/rte-core`, `@rathkit/rte-headless`, `react` (peer dependencies, all optional so that npm installs nothing you did not ask for), so install the ones you use alongside it; `react` comes from your own project.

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

- Install the three packages in the line above; `react` comes from your project. Start from the example above.
- `RteEditor` requires `label`. `defaultValue` is read once; to replace the document later call `editor.setHtml`, with the editor given to `onReady`.
- `onChange` receives the HTML after each change. `readOnly` and `disabled` can change at any time.
- `useCommand(editor, name)` gives a command's state (`enabled`, `active`, `value`); run it with `editor.commands.run(name, argument)`. The editor is `undefined` until ready.

This is a beta: names and behavior may change between releases, and the plugin API is not frozen. Use only the names found here or in the installed package. Reference for this version: [COMMANDS.md](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/docs/COMMANDS.md), [EVENTS.md](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/docs/EVENTS.md).

## More

Documentation: <https://rathkit.com>. Source and issues: <https://github.com/rathkit/rte>. What is checked: [SUPPORT.md](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/docs/SUPPORT.md). Changes: [CHANGELOG.md](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/CHANGELOG.md). How a release is verified: [VERIFY.md](https://github.com/rathkit/rte/blob/v0.8.0-beta.0/docs/VERIFY.md).

## License

[Apache-2.0](LICENSE)
