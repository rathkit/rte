# Footnotes

A footnote is a numbered reference in the text, with its note in a list at the end. The standard editor has them. `footnotes: false` leaves them out.

```js page:guide-footnotes
import { createEditor } from "@rathkit/rte-core/standard";

const element = document.querySelector("#editor");
const editor = createEditor({ element, html: "<p>The river is 210 km long</p>" });

document.querySelector("#add").addEventListener("click", () => {
  editor.commands.run("footnote.insert"); // a reference at the caret, and the caret in its new note
  editor.focus();
});
```

## Writing them

| To | Do this |
| --- | --- |
| add a footnote | Ctrl+Alt+F (Cmd+Option+F on a Mac), or the toolbar button |
| jump between a note and its reference | add Shift to that key |
| remove a footnote | delete its reference. The note goes too, and one undo brings both back |
| write a second paragraph in a note | Enter |

Numbers look after themselves. A new reference before the others becomes 1, and the rest move down with their notes. Cut and paste a reference and its note goes along. Copy it, and the copy gets a note of its own.

## The HTML

```html
<p>Text<sup data-note="n1"><a href="#fn-n1" id="fnref-n1" role="doc-noteref">1</a></sup></p>
<section class="footnotes" role="doc-endnotes"><ol>
  <li id="fn-n1" data-note="n1">The note. <a href="#fnref-n1" role="doc-backlink">↩︎</a></li>
</ol></section>
```

The numbers and links work on a page with no editor. The editor also reads the common footnote HTML that other tools write. In Markdown, a footnote is `[^1]` with `[^1]: text`.

## What to know

- All notes are in one list at the end of the document, also when it is printed.
- A note can hold paragraphs, lists, code and quotes, but not a table or another footnote.
- For an editor you put together yourself, add `footnotes()` from `@rathkit/rte-core/footnotes`. Without it, a document's footnotes still load, show and save, but nothing keeps references and notes together.
- How screen readers announce footnotes has not been tried by hand yet.
