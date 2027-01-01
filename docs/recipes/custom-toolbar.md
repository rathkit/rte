# Recipe: a toolbar of your own

There are three levels, and each is a smaller step than the next: choose what the styled toolbar shows, draw the buttons yourself and let
the headless toolbar make them work, or build the whole thing on the commands. [UI.md](UI.md) and [HEADLESS.md](HEADLESS.md) have the
details; this page does the second one, and the first and last in a few lines.

## 1. Choose what the styled toolbar shows

<!-- live: rte/toolbar -->

```js page:toolbar-layout
import { createEditor } from "@rathkit/rte-core/standard";
import { createStandardUi } from "@rathkit/rte-ui/standard";

const element = document.querySelector("#editor");
const root = document.querySelector("#root");
const editor = createEditor({ element, html: "<p>Hello</p>" });
createStandardUi(editor, {
  root,
  toolbar: { layout: "undo redo | bold italic link", overflow: true }, // without `*`, an item that is not named is left out
});
```

Item ids are those of `editor.ui.items("toolbar.main")`. Put `*` in the layout and every item not named follows, each in its own group.
The full-screen button (`fullscreen: true`) is an item too: a layout without `*` shows it only when it names `fullscreen`.

## 2. Draw the buttons, let the editor make them work

`createToolbar` is the toolbar's behavior with no markup: which items there are, their state (`pressed`, `disabled`), the keyboard
(one tab stop, arrows, Home and End), and what a press runs. `bind` gives that to elements you drew, marked with `data-rte-item`.

```html
<div id="bar"><button data-rte-item="bold">B</button> <button data-rte-item="italic">I</button> <button data-rte-item="undo">Undo</button></div>
<div id="editor" aria-label="Note"></div>
```

```js page:toolbar
import { createEditor } from "@rathkit/rte-core/standard";
import { createToolbar } from "@rathkit/rte-headless";

const editor = createEditor({ element: document.querySelector("#editor"), html: "<p>Hello world</p>" });
const toolbar = createToolbar(editor, { label: "Formatting", layout: "bold italic undo" });
const unbind = toolbar.bind(document.querySelector("#bar"));
// Later: unbind(); toolbar.destroy();
```

What `bind` does for each marked element: it runs the item's command on press, keeps `aria-pressed` and `disabled` in step with the
editor, gives the group `role="toolbar"` with your label, and moves one tab stop between the buttons with the arrow keys. What it does
not do is draw anything: classes, icons and words are yours, and an item the editor does not have is left alone.

## 3. Call the commands

Nothing needs the toolbar. A button of your own can call `editor.commands.run("format.bold")`, and read whether it is on and whether it
can run with `editor.commands.state("format.bold")`, which is `{ enabled, active, value }`. `editor.commands.subscribe(name, callback)`
tells you when that changes. The commands are listed in [COMMANDS.md](COMMANDS.md).

```js page:toolbar-commands
import { createEditor } from "@rathkit/rte-core/standard";

const editor = createEditor({ element: document.querySelector("#editor"), html: "<p>Hello world</p>" });
const bold = document.querySelector("#bold");
bold.addEventListener("mousedown", (event) => event.preventDefault()); // keep the selection in the editor
bold.addEventListener("click", () => editor.commands.run("format.bold"));
editor.commands.subscribe("format.bold", (state) => {
  bold.setAttribute("aria-pressed", String(state.active));
  bold.disabled = !state.enabled;
});
```

Keep the focus in the editor when a button is pressed (the `mousedown` above), or the selection the command acts on is gone before it runs.
`bind` does this for you.
