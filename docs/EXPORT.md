# Getting the document out

| Format | Call |
| --- | --- |
| HTML | `editor.getHtml()`; `editor.getHtml("\n")` puts a block on each line |
| Plain text | `exportText(editor.doc)` from `@rathkit/rte-core`: a line to a block, the cells of a table row apart by tabs |
| Markdown | `exportMarkdown(editor.doc)` from `@rathkit/rte-core/markdown` ([MARKDOWN.md](MARKDOWN.md) says what Markdown can not hold) |

```ts
import { exportText } from "@rathkit/rte-core";
import { exportMarkdown } from "@rathkit/rte-core/markdown";

const html = editor.getHtml();
const text = exportText(editor.doc);
const markdown = exportMarkdown(editor.doc);
```

All three read the document, not the page, and also work on a server with a document from `importHtml`.

## Print

The styled interface's stylesheet (`@rathkit/rte-ui/base.css`) prints the writing without the toolbar, find bar or status line,
and lets it run over as many pages as it needs. What else on your page is printed is up to your own styles. To print a document by
itself, put `editor.getHtml()` into a page of your own and print that.

## Full screen

`createUi(editor, { root, fullscreen: true })`, or `<rte-ui fullscreen>`, adds a toolbar button that lets the editor fill the
window; Escape leaves it, wherever the focus is. `ui.setFullscreen(true)` and `ui.fullscreen` do the same from code. It is a fixed box over the page,
not the browser's full screen mode, so it works on phones too. An ancestor of the editor with a CSS `transform` or `filter` would
keep it inside that ancestor. An ancestor with `isolation: isolate`, or with a `z-index` of its own, would let the page's header or sidebar
lie over the editor and its button: take that style off while `ui.fullscreen` is true (the root has `data-rte-fullscreen` then, so
`.layout:has([data-rte-fullscreen]) { isolation: auto; }` does it).
