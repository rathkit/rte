# Commands

Everything the editor does to a document is a named command: `editor.commands.run("format.bold")`, `editor.commands.state("format.bold")`
(`{ enabled, active, value }`) and `editor.commands.subscribe(name, callback)`. Toolbars, menus, keys and the browser's own formatting
requests all go through them. A command that does not apply returns `false` and changes nothing; in a read-only editor every command that
changes the document is disabled.

## Core

| Command | Argument | Does |
| --- | --- | --- |
| `history.undo`, `history.redo` | | Moves through the history. Typing and deleting in a row are one step |
| `format.bold`, `format.italic`, `format.underline`, `format.strike`, `format.code`, `format.superscript`, `format.subscript`, `format.highlight` | | Toggles the mark on the selection. With a caret it is chosen for the text typed next, and the choice is forgotten when the caret moves |
| `format.color`, `format.background` | a color, or `""` | Text color and highlight: hex, a plain name, or `rgb()`/`hsl()`; anything else is refused. `value` is the current color |
| `format.clear` | | Takes off every mark but a link (for a caret: for the text typed next). Key: `Mod-\` |
| `block.heading` | 0 to 6 | Sets the block to that heading level (0 is a paragraph); the same level again does nothing |
| `block.paragraph` | | Back to a paragraph |
| `block.code` | | Code block on or off for the selected paragraphs and headings. Marks and alignment do not exist in code and are dropped |
| `block.quote` | | Wraps the selected blocks (paragraphs, headings, code blocks, lists) in a quote, or takes them out of it |
| `block.rule` | | A horizontal rule after the block (in place of an empty paragraph), with the caret in a paragraph after it |
| `block.indent`, `block.outdent` | | Moves the selected paragraphs and headings in or out by a step of 2em, up to 8 steps (from the right for a right-to-left block). In a list they are `list.indent` and `list.outdent`. `value` is the current step. Read from `margin-left` (or `margin-right` for right-to-left) in px, pt, in, cm, mm or em, rounded to steps |
| `block.direction` | `ltr`, `rtl`, or `""` | Which way the selected paragraphs and headings read (the `dir` attribute); `""` puts them back to following their surroundings. `value` is the current one. Sets, does not toggle |
| `block.align` | `left`, `center`, `right`, `justify` | Aligns the selected paragraphs and headings |
| `text.insert` | `{ text }` | Types the text at the caret, in place of a selection (a symbol from the Special characters menu). Control characters are refused |
| `document.setHtml` | `{ html }` | Replaces the whole document with this HTML as one undo step; it is read like anything pasted or loaded. The source view uses it |
| `link.set`, `link.remove` | `{ href, newTab }` | Sets or removes the link on the selection or the link under the caret. `newTab` makes it open in a new tab (written as `target="_blank" rel="noopener noreferrer"`; `target` is read the same way). `value` is `{ href, newTab }` for the link at the caret |

## Plugins

| Plugin | Commands |
| --- | --- |
| `lists` | `list.bulleted`, `list.numbered`, `list.definition`, `list.checklist`, `list.toggleChecked`, `list.style`, `list.start`, `list.paragraph`, `list.indent`, `list.outdent` (see `LISTS.md`) |
| `tables` | `table.insert`, `table.rowBefore`, `table.rowAfter`, `table.columnBefore`, `table.columnAfter`, `table.deleteRow`, `table.deleteColumn`, `table.delete`, `table.header`, `table.mergeCells`, `table.splitCell`, `table.columnWidth`, `table.sort`, `table.moveRow`, `table.moveColumn`, `table.nextCell`, `table.previousCell` (see `TABLES.md`) |
| `find` | `find.set` `{ query, matchCase, wholeWord, foldAccents, inSelection }` (its state `value` is `{ query, matchCase, wholeWord, foldAccents, inSelection, open, opens, wraps, matches, index }`: every match in document order and which one is selected, -1 for none; `wraps` counts the times `find.next` or `find.previous` had to wrap round the end of the document), `find.next`, `find.previous`, `find.replace` and `find.replaceAll` with `{ with }`, `find.open` (Mod-f), `find.toggle`, `find.close`. The search is editor state, not document and not history; searching works in a read-only editor, replacing does not. A match lies inside one paragraph, item or cell. With `foldAccents` a letter matches with or without its accents (`é` finds `e` and the other way round, in the composed and the decomposed form), and a match takes an accent mark with its letter; letters that are not an accented form of another, such as `ø` and `ß`, are not folded. With `inSelection` only what lies wholly inside the range that was selected when it was switched on is found and replaced; a caret is no range, so it stays off. The range moves with `find.replace` and `find.replaceAll`, and ends when the document is edited in any other way (and on undo), so `inSelection` reads false again. Replacing keeps the formatting of the first replaced character |
| `images` | `image.insert` with `{ src, alt }`: the address goes through the same check as pasted images (see `IMAGES.md`); `image.update` with `{ alt, width, height, align, caption }` changes the selected image (see `IMAGES.md`) |

### The commands of the plugins, one by one

The same commands as above, one to a row. The page of each feature has the detail.

| Command | Argument | Does |
| --- | --- | --- |
| `list.bulleted`, `list.numbered` | | Makes the selected blocks a bulleted or numbered list, or takes them out of one that already is that kind; from the other kind of list it converts (see `LISTS.md`) |
| `list.definition` | | Makes every selected block a term of a definition list (see `LISTS.md`) |
| `list.checklist` | | Makes the selected paragraphs, or the selected items, tasks with a checkbox; when the first already is a task, makes them ordinary items again |
| `list.toggleChecked` | `{ path }`, optional | Ticks the selected tasks, or clears them when all are ticked (Mod-Enter); with `path` it flips just that item, which is how a click on a checkbox reaches it |
| `list.style` | a style name, or `""` | The marker style of the selected list: `decimal`, `lower-alpha`, `upper-roman` and the like for a numbered list, `disc`, `circle` or `square` for a bulleted one; empty is the default for the depth |
| `list.start` | a whole number | The first number of a numbered list |
| `list.paragraph` | | Starts a new paragraph inside the current item (Mod-Shift-Enter) |
| `list.indent`, `list.outdent` | | Nests the selected items under the item above, or lifts them out a level (Tab and Shift+Tab) |
| `find.set` | `{ query, matchCase, wholeWord, foldAccents, inSelection }` | Starts or changes a search. The state's `value` has the matches in document order and which one is selected |
| `find.next`, `find.previous` | | Selects the next or the previous match, wrapping round the end of the document |
| `find.replace` | `{ with }` | Replaces the selected match with the text, and goes to the next one |
| `find.replaceAll` | `{ with }` | Replaces every match, in one undo step |
| `find.open` | | Opens the find bar (Mod-f) |
| `find.toggle` | | Opens the find bar, or closes it when it is open (the toolbar button) |
| `find.close` | | Closes the find bar and returns the focus to the editor |
| `image.insert` | `{ src, alt }` | Puts an image at the caret, in place of a selection; the address goes through the check pasted images get (see `IMAGES.md`) |
| `image.update` | `{ alt, decorative, width, height, align, caption }`, any of them | Changes the selected image; what is left out stays (see `IMAGES.md`) |
| `image.upload` | `{ file, alt, decorative, at }` | Starts uploading an image file with the `upload` function, and inserts it where it was chosen when it is stored; false for a file that is not an image or is too large (see `IMAGE-UPLOADS.md`) |
| `image.upload.pick` | | Opens the browser's file chooser and runs `image.upload` for each file chosen; not available without a page |
| `image.upload.cancel`, `image.upload.retry` | `{ id }` | Stops an upload that is going, or starts again one that failed |
| `image.upload.update` | a change to the list of uploads | Adds, changes or removes an entry of the list that `image.upload`'s state shows; used by the editor itself |
| `image.upload.done` | `{ image, at }` | Inserts an image that has been stored, as one history step; used by the editor itself |
| `anchor.set` | `{ id }` | Names the paragraph or heading at the caret, so a link to `#id` leads there; an empty name takes the anchor away |
| `anchor.targets` | an id, with or without `#` | Moves the caret to the heading or anchor with that id; its state lists the places a link can lead to |
| `link.open` | | Opens the link at the caret (Ctrl+click, or Cmd+click on Apple systems, on a link in the editor) |
| `embed.insert` | `{ url, title, ratio, caption }` | Inserts an embed after the block the caret is in, when the address is on a provider that was approved |
| `embed.fromLink` | | Turns a link that is alone in its paragraph into an embed, when its provider was approved; the second undo step of a pasted address |
| `footnote.insert` | | Puts a reference at the caret and the caret in its new note |
| `footnote.goto` | | From a note to its reference, and from a reference to its note |
| `markdown.copy` | | Copies the selection, or the whole document when nothing is selected, as Markdown |

## What the browser can ask for

Formatting that arrives as a `beforeinput` event by name (from a context menu, a spell checker, an accessibility tool) runs the matching
command: superscript, subscript, the four justify types, horizontal rule, remove format, font color, background color, indent, outdent and
insert link. Any other input type that the editor does not handle is blocked, not applied, and reported through `onUnhandledInput`.
