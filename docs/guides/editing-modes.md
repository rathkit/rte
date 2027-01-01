# Editing modes

For a field that is not a whole document, such as a title or a short comment, give the editor a `mode`.

```js page:guide-modes
import { createEditor } from "@rathkit/rte-core/standard";

const element = document.querySelector("#editor");
const editor = createEditor({ element, html: "Hello", mode: "single-line" });
```

| `mode` | What it holds | Enter | `getHtml()` gives |
| --- | --- | --- | --- |
| `inline` | text with formatting and links | a line break | `Hello <strong>you</strong><br>there` |
| `single-line` | the same, on one line | nothing | `Hello <strong>you</strong>` |
| `plain` | text only | a line break | `1 &lt; 2<br>next` |

On the element it is an attribute, read once when the editor starts: `<rte-editor mode="single-line" name="title" label="Title">`. The framework packages take `mode` with the other options.

## What changes

- There is no `<p>` around the content, and an empty field is `""`.
- Pasted or loaded blocks become lines, or are joined with spaces on a single line. Pictures, footnotes and table structure are left out.
- The toolbar shows only what fits the mode.

## Plain text without HTML

`plain` still gives HTML, so `<` is `&lt;`. For the words themselves, with real line breaks:

```js run:guide-plain-text
import { importHtml } from "@rathkit/rte-core";
import { plainText } from "@rathkit/rte-core/modes";

const text = plainText(importHtml("1 &lt; 2<br>next")); // "1 < 2\nnext"
```

In a page, use `plainText(editor.doc)`. A form sends the element's HTML, so send `plainText` yourself if your server wants text.

## What to know

- Enter in a single line does not submit the form. Listen for `keydown` if you want that.
- A long single line wraps.
- For an editor you put together yourself, `mode("inline")` from `@rathkit/rte-core/modes` is the plugin. Leave out the plugins that make blocks.
