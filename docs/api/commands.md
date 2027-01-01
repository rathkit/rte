---
title: "Commands"
description: "Every named command of the editor, with what it takes and whether it is stable."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

Everything the editor does to a document is a named command: `editor.commands.run(name, argument)`. Each is `stable` or `experimental`: see [Stability](STABILITY). The descriptions are the ones in [Commands](COMMANDS).

| Command | Status | Takes | What it does |
| --- | --- | --- | --- |
| `anchor.set` | experimental | `{ id }` | Names the paragraph or heading at the caret, so a link to `#id` leads there; an empty name takes the anchor away |
| `anchor.targets` | experimental | an id, with or without `#` | Moves the caret to the heading or anchor with that id; its state lists the places a link can lead to |
| `block.align` | stable | `left`, `center`, `right`, `justify` | Aligns the selected paragraphs and headings |
| `block.code` | stable |  | Code block on or off for the selected paragraphs and headings. Marks and alignment do not exist in code and are dropped |
| `block.details` | experimental |  | With the caret outside a section: puts the selected blocks in a new open section with an empty summary, and moves the caret into the summary. Inside a section: takes the innermost section away, and its summary becomes a paragraph. `active` while the caret is in a section. Toolbar item `details` |
| `block.direction` | stable | `ltr`, `rtl`, or `""` | Which way the selected paragraphs and headings read (the `dir` attribute); `""` puts them back to following their surroundings. `value` is the current one. Sets, does not toggle |
| `block.heading` | stable | 0 to 6 | Sets the block to that heading level (0 is a paragraph); the same level again does nothing |
| `block.indent` | stable |  | Moves the selected paragraphs and headings in or out by a step of 2em, up to 8 steps (from the right for a right-to-left block). In a list they are `list.indent` and `list.outdent`. `value` is the current step. Read from `margin-left` (or `margin-right` for right-to-left) in px, pt, in, cm, mm or em, rounded to steps |
| `block.outdent` | stable |  | Moves the selected paragraphs and headings in or out by a step of 2em, up to 8 steps (from the right for a right-to-left block). In a list they are `list.indent` and `list.outdent`. `value` is the current step. Read from `margin-left` (or `margin-right` for right-to-left) in px, pt, in, cm, mm or em, rounded to steps |
| `block.paragraph` | stable |  | Back to a paragraph |
| `block.quote` | stable |  | Wraps the selected blocks (paragraphs, headings, code blocks, lists) in a quote, or takes them out of it |
| `block.rule` | stable |  | A horizontal rule after the block (in place of an empty paragraph), with the caret in a paragraph after it |
| `code.copy` | experimental |  | Writes the block's text to the system clipboard (`navigator.clipboard`); does not change the document |
| `code.indent` | experimental |  | Indents the selected lines of a code block, or takes an indent away. Enabled in a code block |
| `code.language` | experimental | a language from `languages`, or `""` for none | Sets the language of the selected code blocks. Enabled where a code block is selected. Value: its language (`""` for none) |
| `code.outdent` | experimental |  | Indents the selected lines of a code block, or takes an indent away. Enabled in a code block |
| `details.backspace` | experimental |  | What Enter and Backspace run inside a section (the keys are in [the guide](https://rathkit.com/docs/rte/guides/collapsible-sections/)) |
| `details.enter` | experimental |  | What Enter and Backspace run inside a section (the keys are in [the guide](https://rathkit.com/docs/rte/guides/collapsible-sections/)) |
| `details.toggle` | experimental | `{ path }`, `{ open }`, both optional | Opens or closes the section the caret is in, or the one at `path`; `open` sets it instead of switching it. Closing the section the caret is in moves the caret to its summary. Value: whether it is open |
| `document.setHtml` | stable | `{ html }` | Replaces the whole document with this HTML as one undo step; it is read like anything pasted or loaded. The source view uses it |
| `embed.fromLink` | experimental |  | Turns a link that is alone in its paragraph into an embed, when its provider was approved; the second undo step of a pasted address |
| `embed.insert` | experimental | `{ url, title, ratio, caption }` | Inserts an embed after the block the caret is in, when the address is on a provider that was approved |
| `find.close` | stable |  | Closes the find bar and returns the focus to the editor |
| `find.next` | stable |  | Selects the next or the previous match, wrapping round the end of the document |
| `find.open` | stable |  | Opens the find bar (Mod-f) |
| `find.previous` | stable |  | Selects the next or the previous match, wrapping round the end of the document |
| `find.replace` | stable | `{ with }` | Replaces the selected match with the text, and goes to the next one |
| `find.replaceAll` | stable | `{ with }` | Replaces every match, in one undo step |
| `find.set` | stable | `{ query, matchCase, wholeWord, foldAccents, inSelection }` | Starts or changes a search. The state's `value` has the matches in document order and which one is selected |
| `find.toggle` | stable |  | Opens the find bar, or closes it when it is open (the toolbar button) |
| `font.family` | experimental | a listed family's value, or `""` | Puts the family on the selected text, or takes it away with `""`. With a caret it is chosen for the text typed next. A value not in the list changes nothing. Value: the family of the first selected character, or of the character before the caret |
| `font.size` | experimental | a listed size's value, or `""` | Puts the size on the selected text, or takes it away with `""`. With a caret it is chosen for the text typed next. A value not in the list changes nothing. Value: the size of the first selected character, or of the character before the caret |
| `footnote.goto` | experimental |  | From a note to its reference, and from a reference to its note |
| `footnote.insert` | experimental |  | Puts a reference at the caret and the caret in its new note |
| `format.background` | stable | a color, or `""` | Text color and highlight: hex, a plain name, or `rgb()`/`hsl()`; anything else is refused. `value` is the current color |
| `format.bold` | stable |  | Toggles the mark on the selection. With a caret it is chosen for the text typed next, and the choice is forgotten when the caret moves |
| `format.clear` | stable |  | Takes off every mark but a link (for a caret: for the text typed next). Key: `Mod-\` |
| `format.code` | stable |  | Toggles the mark on the selection. With a caret it is chosen for the text typed next, and the choice is forgotten when the caret moves |
| `format.color` | stable | a color, or `""` | Text color and highlight: hex, a plain name, or `rgb()`/`hsl()`; anything else is refused. `value` is the current color |
| `format.highlight` | stable |  | Toggles the mark on the selection. With a caret it is chosen for the text typed next, and the choice is forgotten when the caret moves |
| `format.italic` | stable |  | Toggles the mark on the selection. With a caret it is chosen for the text typed next, and the choice is forgotten when the caret moves |
| `format.strike` | stable |  | Toggles the mark on the selection. With a caret it is chosen for the text typed next, and the choice is forgotten when the caret moves |
| `format.subscript` | stable |  | Toggles the mark on the selection. With a caret it is chosen for the text typed next, and the choice is forgotten when the caret moves |
| `format.superscript` | stable |  | Toggles the mark on the selection. With a caret it is chosen for the text typed next, and the choice is forgotten when the caret moves |
| `format.underline` | stable |  | Toggles the mark on the selection. With a caret it is chosen for the text typed next, and the choice is forgotten when the caret moves |
| `history.redo` | stable |  | Moves through the history. Typing and deleting in a row are one step |
| `history.undo` | stable |  | Moves through the history. Typing and deleting in a row are one step |
| `image.insert` | stable | `{ src, alt }` | Puts an image at the caret, in place of a selection; the address goes through the check pasted images get (see `IMAGES.md`) |
| `image.update` | stable | `{ alt, decorative, width, height, align, caption }`, any of them | Changes the selected image; what is left out stays (see `IMAGES.md`) |
| `image.upload` | experimental | `{ file, alt, decorative, at }` | Starts uploading an image file with the `upload` function, and inserts it where it was chosen when it is stored; false for a file that is not an image or is too large (see `IMAGE-UPLOADS.md`) |
| `image.upload.cancel` | experimental | `{ id }` | Stops an upload that is going, or starts again one that failed |
| `image.upload.done` | experimental | `{ image, at }` | Inserts an image that has been stored, as one history step; used by the editor itself |
| `image.upload.pick` | experimental |  | Opens the browser's file chooser and runs `image.upload` for each file chosen; not available without a page |
| `image.upload.retry` | experimental | `{ id }` | Stops an upload that is going, or starts again one that failed |
| `image.upload.update` | experimental | a change to the list of uploads | Adds, changes or removes an entry of the list that `image.upload`'s state shows; used by the editor itself |
| `link.open` | experimental |  | Opens the link at the caret (Ctrl+click, or Cmd+click on Apple systems, on a link in the editor) |
| `link.remove` | stable | `{ href, newTab }` | Sets or removes the link on the selection or the link under the caret. `newTab` makes it open in a new tab (written as `target="_blank" rel="noopener noreferrer"`; `target` is read the same way). `value` is `{ href, newTab }` for the link at the caret |
| `link.set` | stable | `{ href, newTab }` | Sets or removes the link on the selection or the link under the caret. `newTab` makes it open in a new tab (written as `target="_blank" rel="noopener noreferrer"`; `target` is read the same way). `value` is `{ href, newTab }` for the link at the caret |
| `list.bulleted` | stable |  | Makes the selected blocks a bulleted or numbered list, or takes them out of one that already is that kind; from the other kind of list it converts (see `LISTS.md`) |
| `list.checklist` | experimental |  | Makes the selected paragraphs, or the selected items, tasks with a checkbox; when the first already is a task, makes them ordinary items again |
| `list.definition` | experimental |  | Makes every selected block a term of a definition list (see `LISTS.md`) |
| `list.indent` | stable |  | Nests the selected items under the item above, or lifts them out a level (Tab and Shift+Tab) |
| `list.numbered` | stable |  | Makes the selected blocks a bulleted or numbered list, or takes them out of one that already is that kind; from the other kind of list it converts (see `LISTS.md`) |
| `list.outdent` | stable |  | Nests the selected items under the item above, or lifts them out a level (Tab and Shift+Tab) |
| `list.paragraph` | stable |  | Starts a new paragraph inside the current item (Mod-Shift-Enter) |
| `list.start` | stable | a whole number | The first number of a numbered list |
| `list.style` | stable | a style name, or `""` | The marker style of the selected list: `decimal`, `lower-alpha`, `upper-roman` and the like for a numbered list, `disc`, `circle` or `square` for a bulleted one; empty is the default for the depth |
| `list.toggleChecked` | experimental | `{ path }`, optional | Ticks the selected tasks, or clears them when all are ticked (Mod-Enter); with `path` it flips just that item, which is how a click on a checkbox reaches it |
| `markdown.copy` | experimental |  | Copies the selection, or the whole document when nothing is selected, as Markdown |
| `style.block` | experimental | a style's name, or `""` | For each selected container (paragraph, heading, list item, cell), puts the style on the innermost block around it that the style fits: the paragraph itself, the list an item is in, or the table a cell is in. If every such block already has that style, the style is taken away. `""` clears the style from the innermost styled block of each. One undo step. A name not in the list, or one that fits nothing at the selection, changes nothing. Value: the class of the innermost block at the caret that some style fits, or `""` |
| `style.inline` | experimental | an inline style's name, or `""` | Puts the style on the selected text; if all of it already has that style, takes it away. `""` takes any inline style away, and so does Clear formatting (`format.clear`). Off with no selection. Value: the inline style of the first selected character, or of the character before the caret |
| `table.border` | experimental | the same choices as `table.cellBorder` | Lines for the whole table from any cell in it: every cell, or with `sides` only the table's outline. The styled interface has a Table lines menu |
| `table.borderBottom` | experimental |  | A thin line along that edge of the selection (the cells on that edge, that side only), on or off; off is `none`. `active` says whether the edge has a line |
| `table.borderLeft` | experimental |  | A thin line along that edge of the selection (the cells on that edge, that side only), on or off; off is `none`. `active` says whether the edge has a line |
| `table.borderRight` | experimental |  | A thin line along that edge of the selection (the cells on that edge, that side only), on or off; off is `none`. `active` says whether the edge has a line |
| `table.borderTop` | experimental |  | A thin line along that edge of the selection (the cells on that edge, that side only), on or off; off is `none`. `active` says whether the edge has a line |
| `table.cellAlign` | stable | `left`, `center`, `right` or `justify` | Aligns the paragraphs and headings of the selected cells (`left` takes the alignment away). Value: the first cell's |
| `table.cellBackground` | experimental | a color, or `""` | The color behind the selected cells (the rectangle a selection runs across, or the caret's cell). Value: the first cell's color |
| `table.cellBorder` | experimental | `default`, `none`, `thin`, `thick`, `dashed`, `dotted`, or `{ style, width, color }`; with `sides: ["top", ...]` (and `line: <preset>` in place of the style) only those edges of the selection | The lines of the selected cells. `default` says nothing; `none` says there are none. The presets use the text color, so they read on any theme. Value: the preset name of the first cell, `""` for sides that differ or a custom line |
| `table.cellVerticalAlign` | experimental | `top`, `middle`, `bottom`, or empty | Where the content of the selected cells sits; empty leaves it to the stylesheet. Value: the first cell's |
| `table.columnAfter` | stable |  | Adds a column before or after the caret's cell. A cell that reaches across the new column grows instead of getting a blank neighbor; widths follow their columns |
| `table.columnBefore` | stable |  | Adds a column before or after the caret's cell. A cell that reaches across the new column grows instead of getting a blank neighbor; widths follow their columns |
| `table.columnWidth` | experimental | `{ width }` | The width of the caret's column: `120`, `120px`, `25%`, or empty for automatic. Anything else changes nothing |
| `table.delete` | stable |  | Removes the table the caret is in |
| `table.deleteColumn` | stable |  | Removes the caret's row or column. Cells that span it shrink or move; the last row or column takes the table away |
| `table.deleteRow` | stable |  | Removes the caret's row or column. Cells that span it shrink or move; the last row or column takes the table away |
| `table.equalWidths` | experimental |  | Gives every column the same share of the table's width (`33.33%` each for three) |
| `table.header` | stable |  | Turns the first row into header cells, or back. Turning it off leaves the corner cell to a header column that is on |
| `table.headerColumn` | stable |  | Turns the first column into header cells, which head their rows, or back |
| `table.insert` | stable | `{ rows, cols, header }` | Puts a table where the caret is (2 by 2 and no header when left out). In place of an empty paragraph, else after the block; a paragraph is kept after a table that ends the document |
| `table.mergeCells` | stable |  | Joins the rectangle of cells the selection runs across (taken out to whole cells) into one that spans them; their content stays, in reading order, and empty paragraphs are dropped |
| `table.moveColumn` | experimental | `{ by }` (-1 or 1), or `{ to, after }` | Moves the caret's row or column a step, or next to the row or column `to` (after it with `after`). Rows or columns tied by a spanning cell move together, a header row stays first, and heights and widths move with them. `cell` names another cell's row or column (used by the grips) |
| `table.moveRow` | experimental | `{ by }` (-1 or 1), or `{ to, after }` | Moves the caret's row or column a step, or next to the row or column `to` (after it with `after`). Rows or columns tied by a spanning cell move together, a header row stays first, and heights and widths move with them. `cell` names another cell's row or column (used by the grips) |
| `table.nextCell` | stable |  | Moves to the next or the previous cell (Tab and Shift+Tab). Tab past the last cell adds a row; Shift+Tab in the first cell is left to the browser; Escape, then Tab, leaves the editor from any cell. Lists inside a cell get Tab first |
| `table.previousCell` | stable |  | Moves to the next or the previous cell (Tab and Shift+Tab). Tab past the last cell adds a row; Shift+Tab in the first cell is left to the browser; Escape, then Tab, leaves the editor from any cell. Lists inside a cell get Tab first |
| `table.properties` | experimental | `{ caption, width, align, headerRow, headerColumn }`, any of them | Changes the caret's table; what is left out stays. `width` is `600`, `600px`, `80%` or empty; `align` is `""`, `center` or `right`. A width the model cannot hold changes nothing at all. One undo step. Value: the same object for the caret's table. The styled interface has Table properties… in the Table menu, a dialog with these fields |
| `table.rowAfter` | stable |  | Adds a row above or below the caret's cell. A cell that reaches across the new row grows instead of getting a blank neighbor |
| `table.rowBefore` | stable |  | Adds a row above or below the caret's cell. A cell that reaches across the new row grows instead of getting a blank neighbor |
| `table.rowHeight` | experimental | `{ height }` | The least height of the rows the selection covers: `40`, `40px`, or empty for automatic |
| `table.sort` | experimental | `"asc"` or `"desc"` | Puts the rows in order by the column of the caret's cell: numbers (`1,200`, `$5`, `12%`) by value and before text, text by the user's language with digits in order, empty cells last either way. A header row stays first, the sort is stable, a row's height moves with it, and the caret stays in its cell. Rows tied together by a cell that spans rows move as one group, ordered by the group's first row; off when there is only one group to order |
| `table.splitCell` | stable |  | Cuts a spanning cell back to single cells: content stays in the top left one |
| `text.insert` | stable | `{ text }` | Types the text at the caret, in place of a selection (a symbol from the Special characters menu). Control characters are refused |
