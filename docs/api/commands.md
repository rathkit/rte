---
title: "Commands"
description: "Every named command of the editor, with what it takes and whether it is stable."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

Everything the editor does to a document is a named command: `editor.commands.run(name, argument)`. Each is `stable` or `experimental`: see [Stability](STABILITY). The descriptions are the ones in [Commands](COMMANDS).

| Command | Status | Takes | What it does |
| --- | --- | --- | --- |
| `anchor.set` | experimental |  |  |
| `anchor.targets` | experimental |  |  |
| `block.align` | stable | `left`, `center`, `right`, `justify` | Aligns the selected paragraphs and headings |
| `block.code` | stable |  | Code block on or off for the selected paragraphs and headings. Marks and alignment do not exist in code and are dropped |
| `block.details` | experimental |  |  |
| `block.direction` | stable | `ltr`, `rtl`, or `""` | Which way the selected paragraphs and headings read (the `dir` attribute); `""` puts them back to following their surroundings. `value` is the current one. Sets, does not toggle |
| `block.heading` | stable | 0 to 6 | Sets the block to that heading level (0 is a paragraph); the same level again does nothing |
| `block.indent` | stable |  | Moves the selected paragraphs and headings in or out by a step of 2em, up to 8 steps (from the right for a right-to-left block). In a list they are `list.indent` and `list.outdent`. `value` is the current step. Read from `margin-left` (or `margin-right` for right-to-left) in px, pt, in, cm, mm or em, rounded to steps |
| `block.outdent` | stable |  | Moves the selected paragraphs and headings in or out by a step of 2em, up to 8 steps (from the right for a right-to-left block). In a list they are `list.indent` and `list.outdent`. `value` is the current step. Read from `margin-left` (or `margin-right` for right-to-left) in px, pt, in, cm, mm or em, rounded to steps |
| `block.paragraph` | stable |  | Back to a paragraph |
| `block.quote` | stable |  | Wraps the selected blocks (paragraphs, headings, code blocks, lists) in a quote, or takes them out of it |
| `block.rule` | stable |  | A horizontal rule after the block (in place of an empty paragraph), with the caret in a paragraph after it |
| `code.copy` | experimental |  |  |
| `code.indent` | experimental |  |  |
| `code.language` | experimental |  |  |
| `code.outdent` | experimental |  |  |
| `details.backspace` | experimental |  |  |
| `details.enter` | experimental |  |  |
| `details.toggle` | experimental |  |  |
| `document.setHtml` | stable | `{ html }` | Replaces the whole document with this HTML as one undo step; it is read like anything pasted or loaded. The source view uses it |
| `embed.fromLink` | experimental |  |  |
| `embed.insert` | experimental |  |  |
| `find.close` | stable |  |  |
| `find.next` | stable |  |  |
| `find.open` | stable |  |  |
| `find.previous` | stable |  |  |
| `find.replace` | stable |  |  |
| `find.replaceAll` | stable |  |  |
| `find.set` | stable |  |  |
| `find.toggle` | stable |  |  |
| `font.family` | experimental |  |  |
| `font.size` | experimental |  |  |
| `footnote.goto` | experimental |  |  |
| `footnote.insert` | experimental |  |  |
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
| `image.insert` | stable |  |  |
| `image.update` | stable |  |  |
| `image.upload` | experimental |  |  |
| `image.upload.cancel` | experimental |  |  |
| `image.upload.done` | experimental |  |  |
| `image.upload.pick` | experimental |  |  |
| `image.upload.retry` | experimental |  |  |
| `image.upload.update` | experimental |  |  |
| `link.open` | experimental |  |  |
| `link.remove` | stable | `{ href, newTab }` | Sets or removes the link on the selection or the link under the caret. `newTab` makes it open in a new tab (written as `target="_blank" rel="noopener noreferrer"`; `target` is read the same way). `value` is `{ href, newTab }` for the link at the caret |
| `link.set` | stable | `{ href, newTab }` | Sets or removes the link on the selection or the link under the caret. `newTab` makes it open in a new tab (written as `target="_blank" rel="noopener noreferrer"`; `target` is read the same way). `value` is `{ href, newTab }` for the link at the caret |
| `list.bulleted` | stable |  |  |
| `list.checklist` | experimental |  |  |
| `list.definition` | experimental |  |  |
| `list.indent` | stable |  |  |
| `list.numbered` | stable |  |  |
| `list.outdent` | stable |  |  |
| `list.paragraph` | stable |  |  |
| `list.start` | stable |  |  |
| `list.style` | stable |  |  |
| `list.toggleChecked` | experimental |  |  |
| `markdown.copy` | experimental |  |  |
| `style.block` | experimental |  |  |
| `style.inline` | experimental |  |  |
| `table.border` | experimental |  |  |
| `table.borderBottom` | experimental |  |  |
| `table.borderLeft` | experimental |  |  |
| `table.borderRight` | experimental |  |  |
| `table.borderTop` | experimental |  |  |
| `table.cellAlign` | stable |  |  |
| `table.cellBackground` | experimental |  |  |
| `table.cellBorder` | experimental |  |  |
| `table.cellVerticalAlign` | experimental |  |  |
| `table.columnAfter` | stable |  |  |
| `table.columnBefore` | stable |  |  |
| `table.columnWidth` | experimental |  |  |
| `table.delete` | stable |  |  |
| `table.deleteColumn` | stable |  |  |
| `table.deleteRow` | stable |  |  |
| `table.equalWidths` | experimental |  |  |
| `table.header` | stable |  |  |
| `table.headerColumn` | stable |  |  |
| `table.insert` | stable |  |  |
| `table.mergeCells` | stable |  |  |
| `table.moveColumn` | experimental |  |  |
| `table.moveRow` | experimental |  |  |
| `table.nextCell` | stable |  |  |
| `table.previousCell` | stable |  |  |
| `table.properties` | experimental |  |  |
| `table.rowAfter` | stable |  |  |
| `table.rowBefore` | stable |  |  |
| `table.rowHeight` | experimental |  |  |
| `table.sort` | experimental |  |  |
| `table.splitCell` | stable |  |  |
| `text.insert` | stable | `{ text }` | Types the text at the caret, in place of a selection (a symbol from the Special characters menu). Control characters are refused |
