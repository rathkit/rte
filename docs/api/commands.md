---
title: "Commands"
description: "Every named command of the editor, with what it takes and whether it is stable."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

Everything the editor does to a document is a named command: `editor.commands.run(name, argument)`. Each is `stable` or `experimental`: see [Stability](STABILITY). The descriptions are the ones in [Commands](COMMANDS) and in the page of each feature.

| Command | Status | Takes | What it does |
| --- | --- | --- | --- |
| `anchor.set` | experimental | `{ id }` | Names the paragraph or heading at the caret, so a link to `#id` leads there; an empty name takes the anchor away ([COMMANDS](COMMANDS)) |
| `anchor.targets` | experimental | an id, with or without `#` | Moves the caret to the heading or anchor with that id; its state lists the places a link can lead to ([COMMANDS](COMMANDS)) |
| `block.align` | stable | `left`, `center`, `right`, `justify` | Aligns the selected paragraphs and headings ([COMMANDS](COMMANDS)) |
| `block.code` | stable |  | Code block on or off for the selected paragraphs and headings. Marks and alignment do not exist in code and are dropped ([COMMANDS](COMMANDS)) |
| `block.details` | experimental |  | With the caret outside a section: puts the selected blocks in a new open section with an empty summary, and moves the caret into the summary. Inside a section: takes the innermost section away, and its summary becomes a paragraph. `active` while the caret is in a section. Toolbar item `details`. ([DETAILS](DETAILS)) |
| `block.direction` | stable | `ltr`, `rtl`, or `""` | Which way the selected paragraphs and headings read (the `dir` attribute); `""` puts them back to following their surroundings. `value` is the current one. Sets, does not toggle ([COMMANDS](COMMANDS)) |
| `block.heading` | stable | 0 to 6 | Sets the block to that heading level (0 is a paragraph); the same level again does nothing ([COMMANDS](COMMANDS)) |
| `block.indent` | stable |  | Moves the selected paragraphs and headings in or out by a step of 2em, up to 8 steps (from the right for a right-to-left block). In a list they are `list.indent` and `list.outdent`. `value` is the current step. Read from `margin-left` (or `margin-right` for right-to-left) in px, pt, in, cm, mm or em, rounded to steps ([COMMANDS](COMMANDS)) |
| `block.outdent` | stable |  | Moves the selected paragraphs and headings in or out by a step of 2em, up to 8 steps (from the right for a right-to-left block). In a list they are `list.indent` and `list.outdent`. `value` is the current step. Read from `margin-left` (or `margin-right` for right-to-left) in px, pt, in, cm, mm or em, rounded to steps ([COMMANDS](COMMANDS)) |
| `block.paragraph` | stable |  | Back to a paragraph ([COMMANDS](COMMANDS)) |
| `block.quote` | stable |  | Wraps the selected blocks (paragraphs, headings, code blocks, lists) in a quote, or takes them out of it ([COMMANDS](COMMANDS)) |
| `block.rule` | stable |  | A horizontal rule after the block (in place of an empty paragraph), with the caret in a paragraph after it ([COMMANDS](COMMANDS)) |
| `code.copy` | experimental | none | writes the block's text to the system clipboard (`navigator.clipboard`); does not change the document ([CODE-BLOCKS](CODE-BLOCKS)) |
| `code.indent` | experimental | none | enabled in a code block ([CODE-BLOCKS](CODE-BLOCKS)) |
| `code.language` | experimental | a language from `languages`, or `""` for none | enabled where a code block is selected; `value` is its language (`""` for none) ([CODE-BLOCKS](CODE-BLOCKS)) |
| `code.outdent` | experimental | none | enabled in a code block ([CODE-BLOCKS](CODE-BLOCKS)) |
| `details.backspace` | experimental |  | Behind the Enter and Backspace keys below. ([DETAILS](DETAILS)) |
| `details.enter` | experimental |  | Behind the Enter and Backspace keys below. ([DETAILS](DETAILS)) |
| `details.toggle` | experimental |  | Opens or closes the section the caret is in, or the one at `{ path }`. `{ open: true }` or `{ open: false }` sets it. Closing the section the caret is in moves the caret to its summary. `value` is whether it is open. ([DETAILS](DETAILS)) |
| `document.setHtml` | stable | `{ html }` | Replaces the whole document with this HTML as one undo step; it is read like anything pasted or loaded. The source view uses it ([COMMANDS](COMMANDS)) |
| `embed.fromLink` | experimental |  | Turns a link that is alone in its paragraph into an embed, when its provider was approved; the second undo step of a pasted address ([COMMANDS](COMMANDS)) |
| `embed.insert` | experimental | `{ url, title, ratio, caption }` | Inserts an embed after the block the caret is in, when the address is on a provider that was approved ([COMMANDS](COMMANDS)) |
| `find.close` | stable |  | Closes the find bar and returns the focus to the editor ([COMMANDS](COMMANDS)) |
| `find.next` | stable |  | Selects the next or the previous match, wrapping round the end of the document ([COMMANDS](COMMANDS)) |
| `find.open` | stable |  | Opens the find bar (Mod-f) ([COMMANDS](COMMANDS)) |
| `find.previous` | stable |  | Selects the next or the previous match, wrapping round the end of the document ([COMMANDS](COMMANDS)) |
| `find.replace` | stable | `{ with }` | Replaces the selected match with the text, and goes to the next one ([COMMANDS](COMMANDS)) |
| `find.replaceAll` | stable | `{ with }` | Replaces every match, in one undo step ([COMMANDS](COMMANDS)) |
| `find.set` | stable | `{ query, matchCase, wholeWord, foldAccents, inSelection }` | Starts or changes a search. The state's `value` has the matches in document order and which one is selected ([COMMANDS](COMMANDS)) |
| `find.toggle` | stable |  | Opens the find bar, or closes it when it is open (the toolbar button) ([COMMANDS](COMMANDS)) |
| `font.family` | experimental | a listed family's value, or `""` | Puts the family on the selected text, or takes it away with `""`. With a caret it is chosen for the text typed next. A value not in the list changes nothing. Value: the family of the first selected character, or of the character before the caret ([FONTS](FONTS)) |
| `font.size` | experimental | a listed size's value, or `""` | The same, for the size ([FONTS](FONTS)) |
| `footnote.goto` | experimental |  | From a note to its reference, and from a reference to its note ([COMMANDS](COMMANDS)) |
| `footnote.insert` | experimental |  | Puts a reference at the caret and the caret in its new note ([COMMANDS](COMMANDS)) |
| `format.background` | stable | a color, or `""` | Text color and highlight: hex, a plain name, or `rgb()`/`hsl()`; anything else is refused. `value` is the current color ([COMMANDS](COMMANDS)) |
| `format.bold` | stable |  | Toggles the mark on the selection. With a caret it is chosen for the text typed next, and the choice is forgotten when the caret moves ([COMMANDS](COMMANDS)) |
| `format.clear` | stable |  | Takes off every mark but a link (for a caret: for the text typed next). Key: `Mod-\` ([COMMANDS](COMMANDS)) |
| `format.code` | stable |  | Toggles the mark on the selection. With a caret it is chosen for the text typed next, and the choice is forgotten when the caret moves ([COMMANDS](COMMANDS)) |
| `format.color` | stable | a color, or `""` | Text color and highlight: hex, a plain name, or `rgb()`/`hsl()`; anything else is refused. `value` is the current color ([COMMANDS](COMMANDS)) |
| `format.highlight` | stable |  | Toggles the mark on the selection. With a caret it is chosen for the text typed next, and the choice is forgotten when the caret moves ([COMMANDS](COMMANDS)) |
| `format.italic` | stable |  | Toggles the mark on the selection. With a caret it is chosen for the text typed next, and the choice is forgotten when the caret moves ([COMMANDS](COMMANDS)) |
| `format.strike` | stable |  | Toggles the mark on the selection. With a caret it is chosen for the text typed next, and the choice is forgotten when the caret moves ([COMMANDS](COMMANDS)) |
| `format.subscript` | stable |  | Toggles the mark on the selection. With a caret it is chosen for the text typed next, and the choice is forgotten when the caret moves ([COMMANDS](COMMANDS)) |
| `format.superscript` | stable |  | Toggles the mark on the selection. With a caret it is chosen for the text typed next, and the choice is forgotten when the caret moves ([COMMANDS](COMMANDS)) |
| `format.underline` | stable |  | Toggles the mark on the selection. With a caret it is chosen for the text typed next, and the choice is forgotten when the caret moves ([COMMANDS](COMMANDS)) |
| `history.redo` | stable |  | Moves through the history. Typing and deleting in a row are one step ([COMMANDS](COMMANDS)) |
| `history.undo` | stable |  | Moves through the history. Typing and deleting in a row are one step ([COMMANDS](COMMANDS)) |
| `image.insert` | stable | `{ src, alt }` | Puts an image at the caret, in place of a selection; the address goes through the check pasted images get (see `IMAGES.md`) ([COMMANDS](COMMANDS)) |
| `image.update` | stable | `{ alt, decorative, width, height, align, caption }`, any of them | Changes the selected image; what is left out stays (see `IMAGES.md`) ([COMMANDS](COMMANDS)) |
| `image.upload` | experimental | `{ file, alt, decorative, at }` | Starts uploading an image file with the `upload` function, and inserts it where it was chosen when it is stored; false for a file that is not an image or is too large (see `IMAGE-UPLOADS.md`) ([COMMANDS](COMMANDS)) |
| `image.upload.cancel` | experimental | `{ id }` | Stops an upload that is going, or starts again one that failed ([COMMANDS](COMMANDS)) |
| `image.upload.done` | experimental | `{ image, at }` | Inserts an image that has been stored, as one history step; used by the editor itself ([COMMANDS](COMMANDS)) |
| `image.upload.pick` | experimental |  | Opens the browser's file chooser and runs `image.upload` for each file chosen; not available without a page ([COMMANDS](COMMANDS)) |
| `image.upload.retry` | experimental | `{ id }` | Stops an upload that is going, or starts again one that failed ([COMMANDS](COMMANDS)) |
| `image.upload.update` | experimental | a change to the list of uploads | Adds, changes or removes an entry of the list that `image.upload`'s state shows; used by the editor itself ([COMMANDS](COMMANDS)) |
| `link.open` | experimental |  | Opens the link at the caret (Ctrl+click, or Cmd+click on Apple systems, on a link in the editor) ([COMMANDS](COMMANDS)) |
| `link.remove` | stable | `{ href, newTab }` | Sets or removes the link on the selection or the link under the caret. `newTab` makes it open in a new tab (written as `target="_blank" rel="noopener noreferrer"`; `target` is read the same way). `value` is `{ href, newTab }` for the link at the caret ([COMMANDS](COMMANDS)) |
| `link.set` | stable | `{ href, newTab }` | Sets or removes the link on the selection or the link under the caret. `newTab` makes it open in a new tab (written as `target="_blank" rel="noopener noreferrer"`; `target` is read the same way). `value` is `{ href, newTab }` for the link at the caret ([COMMANDS](COMMANDS)) |
| `list.bulleted` | stable |  | Makes the selected blocks a bulleted or numbered list, or takes them out of one that already is that kind; from the other kind of list it converts (see `LISTS.md`) ([COMMANDS](COMMANDS)) |
| `list.checklist` | experimental |  | Makes the selected paragraphs, or the selected items, tasks with a checkbox; when the first already is a task, makes them ordinary items again ([COMMANDS](COMMANDS)) |
| `list.definition` | experimental |  | Makes every selected block a term of a definition list (see `LISTS.md`) ([COMMANDS](COMMANDS)) |
| `list.indent` | stable |  | Nests the selected items under the item above, or lifts them out a level (Tab and Shift+Tab) ([COMMANDS](COMMANDS)) |
| `list.numbered` | stable |  | Makes the selected blocks a bulleted or numbered list, or takes them out of one that already is that kind; from the other kind of list it converts (see `LISTS.md`) ([COMMANDS](COMMANDS)) |
| `list.outdent` | stable |  | Nests the selected items under the item above, or lifts them out a level (Tab and Shift+Tab) ([COMMANDS](COMMANDS)) |
| `list.paragraph` | stable |  | Starts a new paragraph inside the current item (Mod-Shift-Enter) ([COMMANDS](COMMANDS)) |
| `list.start` | stable | a whole number | The first number of a numbered list ([COMMANDS](COMMANDS)) |
| `list.style` | stable | a style name, or `""` | The marker style of the selected list: `decimal`, `lower-alpha`, `upper-roman` and the like for a numbered list, `disc`, `circle` or `square` for a bulleted one; empty is the default for the depth ([COMMANDS](COMMANDS)) |
| `list.toggleChecked` | experimental | `{ path }`, optional | Ticks the selected tasks, or clears them when all are ticked (Mod-Enter); with `path` it flips just that item, which is how a click on a checkbox reaches it ([COMMANDS](COMMANDS)) |
| `markdown.copy` | experimental |  | Copies the selection, or the whole document when nothing is selected, as Markdown ([COMMANDS](COMMANDS)) |
| `style.block` | experimental | a style's name, or `""` | For each selected container (paragraph, heading, list item, cell), puts the style on the innermost block around it that the style fits: the paragraph itself, the list an item is in, or the table a cell is in. If every such block already has that style, the style is taken away. `""` clears the style from the innermost styled block of each. One undo step. A name not in the list, or one that fits nothing at the selection, changes nothing. Value: the class of the innermost block at the caret that some style fits, or `""` ([PRESETS](PRESETS)) |
| `style.inline` | experimental | an inline style's name, or `""` | Puts the style on the selected text; if all of it already has that style, takes it away. `""` takes any inline style away, and so does Clear formatting (`format.clear`). Off with no selection. Value: the inline style of the first selected character, or of the character before the caret ([PRESETS](PRESETS)) |
| `table.border` | experimental | the same choices as `table.cellBorder` | Lines for the whole table from any cell in it: every cell, or with `sides` only the table's outline. The styled interface has a Table lines menu. ([TABLES](TABLES)) |
| `table.borderBottom` | experimental |  | A thin line along that edge of the selection (the cells on that edge, that side only), on or off; off is `none`. `active` says whether the edge has a line ([TABLES](TABLES)) |
| `table.borderLeft` | experimental |  | A thin line along that edge of the selection (the cells on that edge, that side only), on or off; off is `none`. `active` says whether the edge has a line ([TABLES](TABLES)) |
| `table.borderRight` | experimental |  | A thin line along that edge of the selection (the cells on that edge, that side only), on or off; off is `none`. `active` says whether the edge has a line ([TABLES](TABLES)) |
| `table.borderTop` | experimental |  | A thin line along that edge of the selection (the cells on that edge, that side only), on or off; off is `none`. `active` says whether the edge has a line ([TABLES](TABLES)) |
| `table.cellAlign` | stable |  | `left`, `center`, `right` or `justify`: the paragraphs and headings of the selected cells (`left` takes the alignment away). Value: the first cell's ([TABLES](TABLES)) |
| `table.cellBackground` | experimental | a color, or `""` | The color behind the selected cells (the rectangle a selection runs across, or the caret's cell). Value: the first cell's color ([TABLES](TABLES)) |
| `table.cellBorder` | experimental | `default`, `none`, `thin`, `thick`, `dashed`, `dotted`, or `{ style, width, color }`; with `sides: ["top", ...]` (and `line: <preset>` in place of the style) only those edges of the selection | The lines of the selected cells. `default` says nothing; `none` says there are none. The presets use the text color, so they read on any theme. Value: the preset name of the first cell, `""` for sides that differ or a custom line ([TABLES](TABLES)) |
| `table.cellVerticalAlign` | experimental |  | `top`, `middle`, `bottom`, or empty for the stylesheet's choice, for the selected cells. Value: the first cell's ([TABLES](TABLES)) |
| `table.columnAfter` | stable |  | The same for columns; widths follow their columns ([TABLES](TABLES)) |
| `table.columnBefore` | stable |  | The same for columns; widths follow their columns ([TABLES](TABLES)) |
| `table.columnWidth` | experimental |  | `{ width }` for the caret's column: `120`, `120px`, `25%`, or empty for automatic. Anything else changes nothing ([TABLES](TABLES)) |
| `table.delete` | stable |  | Removes the table ([TABLES](TABLES)) |
| `table.deleteColumn` | stable |  | Removes one. Cells that span it shrink or move; the last row or column takes the table away ([TABLES](TABLES)) |
| `table.deleteRow` | stable |  | Removes one. Cells that span it shrink or move; the last row or column takes the table away ([TABLES](TABLES)) |
| `table.equalWidths` | experimental |  | Gives every column the same share of the table's width (`33.33%` each for three) ([TABLES](TABLES)) |
| `table.header` | stable |  | Turns the first row into header cells, or back. Turning it off leaves the corner cell to a header column that is on ([TABLES](TABLES)) |
| `table.headerColumn` | stable |  | The same for the first column: its cells head their rows ([TABLES](TABLES)) |
| `table.insert` | stable |  | Puts a table where the caret is: `{ rows, cols, header }` (default 2 by 2, no header). In place of an empty paragraph, else after the block; a paragraph is kept after a table that ends the document ([TABLES](TABLES)) |
| `table.mergeCells` | stable |  | Joins the rectangle of cells the selection runs across (taken out to whole cells) into one that spans them; their content stays, in reading order, and empty paragraphs are dropped ([TABLES](TABLES)) |
| `table.moveColumn` | experimental | `{ by }` (-1 or 1), or `{ to, after }` | Moves the caret's row or column a step, or next to the row or column `to` (after it with `after`). Rows or columns tied by a spanning cell move together, a header row stays first, and heights and widths move with them. `cell` names another cell's row or column (used by the grips) ([TABLES](TABLES)) |
| `table.moveRow` | experimental | `{ by }` (-1 or 1), or `{ to, after }` | Moves the caret's row or column a step, or next to the row or column `to` (after it with `after`). Rows or columns tied by a spanning cell move together, a header row stays first, and heights and widths move with them. `cell` names another cell's row or column (used by the grips) ([TABLES](TABLES)) |
| `table.nextCell` | stable |  | Tab and Shift+Tab. Tab past the last cell adds a row; Shift+Tab in the first cell is left to the browser; Escape, then Tab, leaves the editor from any cell. Lists inside a cell get Tab first ([TABLES](TABLES)) |
| `table.previousCell` | stable |  | Tab and Shift+Tab. Tab past the last cell adds a row; Shift+Tab in the first cell is left to the browser; Escape, then Tab, leaves the editor from any cell. Lists inside a cell get Tab first ([TABLES](TABLES)) |
| `table.properties` | experimental |  | `{ caption, width, align, headerRow, headerColumn }`, any of them; what is left out stays. `width` is `600`, `600px`, `80%` or empty; `align` is `""`, `center` or `right`. A width the model cannot hold changes nothing at all. One undo step. Value: the same object for the caret's table. The styled interface has Table properties… in the Table menu, a dialog with these fields ([TABLES](TABLES)) |
| `table.rowAfter` | stable |  | Adds a row above or below the caret's cell. A cell that reaches across the new row grows instead of getting a blank neighbor ([TABLES](TABLES)) |
| `table.rowBefore` | stable |  | Adds a row above or below the caret's cell. A cell that reaches across the new row grows instead of getting a blank neighbor ([TABLES](TABLES)) |
| `table.rowHeight` | experimental | `{ height }` | The least height of the rows the selection covers: `40`, `40px`, or empty for automatic ([TABLES](TABLES)) |
| `table.sort` | experimental | `"asc"` or `"desc"` | Puts the rows in order by the column of the caret's cell: numbers (`1,200`, `$5`, `12%`) by value and before text, text by the user's language with digits in order, empty cells last either way. A header row stays first, the sort is stable, a row's height moves with it, and the caret stays in its cell. Rows tied together by a cell that spans rows move as one group, ordered by the group's first row; off when there is only one group to order ([TABLES](TABLES)) |
| `table.splitCell` | stable |  | Cuts a spanning cell back to single cells: content stays in the top left one ([TABLES](TABLES)) |
| `text.insert` | stable | `{ text }` | Types the text at the caret, in place of a selection (a symbol from the Special characters menu). Control characters are refused ([COMMANDS](COMMANDS)) |
