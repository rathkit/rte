# Editing modes

For a field that is not a whole document, give the standard editor a `mode`:

| `mode` | What it holds | Enter | The HTML |
| --- | --- | --- | --- |
| `inline` | text with marks and links, on one or more lines | a line break | `Hello <strong>you</strong><br>there` |
| `single-line` | text with marks and links, on one line | does nothing | `Hello <strong>you</strong>` |
| `plain` | text only, on one or more lines | a line break | `1 &lt; 2<br>next` |

Without a mode the editor is the usual block editor.

```ts
import { createEditor } from "@rathkit/rte-core/standard";

const editor = createEditor({ element, html: "Hello", mode: "single-line" });
```

On the element it is an attribute, read when the editor is built: `<rte-editor mode="single-line" name="title" label="Title">`.
The React, Vue, Angular, Svelte and jQuery wrappers take `mode` with the other options.

## What every mode does

- The document is one paragraph. Whatever arrives (HTML you load, paste, drop, a command) is brought to that shape: blocks become
  lines (or are joined with spaces on a single line), and pictures, footnotes and table structure are left out.
- `getHtml()` has no `<p>` around the content. An empty field is `""`.
- Find and replace, counts, `maxLength`, undo and paste cleaning work as usual.
- The toolbar items that need blocks are not there; in `plain` neither are the formatting ones.
- Lists, tables, footnotes and images are not added, whatever their options say. Typed block shortcuts (`# `, `> `) are off.

## Plain text

The value is still HTML, so it is safe wherever HTML from the editor is: `<` is `&lt;`, and a line break is `<br>`. For the words
themselves, with real newlines:

```ts
import { plainText } from "@rathkit/rte-core/modes";

plainText(editor.doc); // "1 < 2\nnext"
```

A form submits the element's HTML, so a server that wants plain text has to turn it back, or the page can send `plainText` itself.

## Your own editor

`mode()` from `@rathkit/rte-core/modes` is a plugin, for an editor you put together yourself. Add it without the plugins that make
blocks.

```ts
import { Editor } from "@rathkit/rte-core/dom";
import { mode } from "@rathkit/rte-core/modes";

new Editor({ element, plugins: [mode("inline")] });
```

## Limits

- Enter in a single line does not submit the form. Listen for `keydown` if you want that.
- A long single line wraps, as other text does.
- The block commands are still registered. Run from code, they change nothing, except `block.rule`, which can add a line break.
