# Tables

Tables are in the core model (a document with tables loads, draws, saves and survives deleting around them with no plugin) and the
editing commands are the free `@rathkit/rte-core/tables` plugin, part of the standard editor.

## Model

A table is rows of cells. A cell has `header`, `colspan`, `rowspan` and its own blocks (paragraphs, lists, even another table). The
table may carry `widths`: one entry per column of the grid, a CSS length in `px` or `%`, or `null` for automatic. It is absent when every
column is automatic. HTML in: `<colgroup><col>` widths, else the widths the first row's single-column cells ask for (`width` attribute or
style). Only plain numbers with `px` or `%` are widths; `9em`, `calc(...)` and the like are ignored. HTML out: a `<colgroup>`.

A cell may have a `background` (a plain color) and lines: `border`, one line all round (solid, dashed or dotted, 1 to 8 px, a color), or `null` for none whatever a stylesheet says; or, where the sides differ, `borders` with a line (or `null`) for each side that has been said. A side that has not been said is left to the stylesheet (the styled interface draws a grid). The same four sides are always kept as one `border`. The table may carry
`heights`, the least height of each row in `px`, like `widths` for columns. HTML in: a cell's `background-color`, `background` (when it is a plain color) or
`bgcolor`, its `border` shorthand, and a row's (or its first cell's) `height`; `border-top`, `border-right`, `border-bottom` and `border-left` for lines that differ by side; anything else (images, gradients, double lines) is
dropped. Cell styles are read when a document is loaded, not from a paste, like text colors. HTML out: `style` on the cell and the row.

A cell may say where its content sits from top to bottom (`valign`: `top`, `middle` or `bottom`); absent leaves it to the stylesheet. Left and right
alignment in a cell is the alignment of the paragraphs in it, so it needs nothing new in the model. HTML in (loading only): `vertical-align` or `valign`
on the cell; `text-align` or `align` on the cell becomes the alignment of its paragraphs that say none. HTML out: `vertical-align` in the cell's style,
and `text-align` on each paragraph.

The table itself may carry a `caption` (plain text, at most 1,000 characters), a `width` (in the form a column width takes) and an `align`
(`center` or `right`; absent is at the start). HTML in: `<caption>` inside the table, as text (on load and on paste: it is content, not looks);
the table's `width` style or attribute (always, like column widths); auto margins or the old `align` attribute (loading only). HTML out:
`<caption>` first, then `style="width: ...; margin-left: auto; margin-right: auto;"` as needed. The placement is margins, never a float,
so text does not wrap round a table. A caption is drawn above the table in the editor and is not editable there: the properties dialog sets it.

### Header cells and scope

A header cell is written with a `scope` that follows its row: in a row of nothing but header cells each heads its column (`scope="col"`); a
header cell among data cells heads its row (`scope="row"`). So a header row, a header column, and both, read right. The editor draws the
same `scope` on its own cells, so assistive technology reads the table the same way while it is edited. The caption is the table's name.

## Commands

The commands, from `table.insert` to `table.previousCell`, are in [COMMANDS.md](COMMANDS.md).

The styled interface offers the commands in a Table menu, and the look of cells (fill, line, alignment, row height) in a Cell style menu.

## Editing next to tables

These rules are in the core, so they hold without the plugin:

- Backspace at the start of a cell and Delete at the end of one do nothing; cells are never joined.
- Backspace just after a table and Delete just before one move the caret into the table's last or first cell.
- A selection from one cell to another in the same table trims the two ends and empties the cells in between.
- A selection that runs across the edge of a table deletes only the part outside it. A table wholly inside the selection is removed as a table.
- Enter inside a cell makes another paragraph in that cell.

## Drawing

Typing in a cell draws that cell. The table, the other rows and the other cells keep their elements, so the browser has nothing to lay
out again (typing in a 500-cell table: about 5 ms, against 15 before).

## Selecting cells and resizing columns

When a selection starts in one cell and ends in another cell of the same table, the tables plugin's view part puts `data-rte-cell-selected` on every cell of the
rectangle between them (taken out to whole cells, as Merge does), so a theme can show what Merge would act on. The styled interface tints
those cells and outlines them. The marks are attributes on the drawn cells, not part of the document.

A pointer on a cell's right edge shows a resize cursor. Dragging draws a guide line and, on release, runs `table.columnWidth` for the column
that edge belongs to (the last column a spanning cell covers), so the width is one undo step. Double-clicking an edge puts the column back to
automatic. The bottom edge of a row works the same way through `table.rowHeight` (with `cell`, the row of that cell). Where the tables plugin is not installed, or the editor is read-only, edges do nothing. Touch input has not been tried.

Dragging the mouse from one cell to another selects the rectangle between them in all three engines (Firefox reports such a drag as one range per cell; the view reads it from the first to the last).

## Pasting a table into a table

A table pasted with the caret (or a selection) in a table cell fills the cells, cell by cell, from the selected cell, as pasting copied spreadsheet cells into a spreadsheet does; the table grows by blank rows and columns for what does not fit. Each filled cell keeps its own kind (header or not) and size and takes the pasted cell's content, and its fill and line if the pasted cell has them. One pasted cell fills every selected cell. This is the tables plugin's (it owns the table cells, through the `cell` behavior), so without the plugin a pasted table goes in as a table, inside the cell. Plain text with tabs between cells and a line to a row (as a spreadsheet or terminal copies it) pasted into a table is read as cells the same way.

## Handles

While the caret is in a table (at the top level of the document) and the editor has the focus, two handles sit outside it: a square left of the
caret's row and one above its column. Dragging the row handle up or down, or the column handle left or right, shows a guide and, on release,
runs `table.moveRow` or `table.moveColumn` (one undo step). The Table menu has Move row up and down and Move column left and right for the
keyboard. When the last pointer used was a finger, two more handles sit on the caret's cell, at its right and bottom edge, to set the column's
width and the row's height (`table.columnWidth`, `table.rowHeight`), because the thin edges are not something a finger can hold. They are
elements outside the document. Touch dragging is checked with touch events in Chromium; Firefox has no touch emulation to check it with.

## Large tables

A change to a cell redraws that cell only, and everything that reads the table's grid reads it once per table, so the editor's own cost of a keystroke does not grow with the table. The browser's layout of the table does. In Chromium typing in a cell takes about 9 ms at 5,000 cells and 24 ms at 20,000 (`MEASUREMENTS.md` has the figures and the method).

## Nested tables

A cell may hold a table, read from HTML and written back as it was (`table-props.test.ts`). Every table command acts on the innermost table the
caret is in: inside a nested table, Insert row adds a row to it, not to the table around it, and its properties are its own. Tab moves
between the cells of the innermost table. The editor does not make nested tables itself: Insert table with the caret in a cell puts the new
table after the table the caret is in, and a table pasted into a cell fills the cells (above). So a nested table comes only from loaded
content, and is kept and edited. The handles at the edges are drawn only for a table at the top level of the document.

## A structure check for accessibility

`tables/properties.test.ts` has a structure check that reads the HTML out and fails when a table has no caption first, a header cell without
the scope its position calls for, an empty header cell, or rows of different widths. A table made with the commands (insert, Table
properties with a caption, a header row and a header column, text in every cell) passes it, and so does a table read from HTML with header
cells and no `scope`. The browser checks take the roles and names of a table in the editor as Playwright computes them from the page in
Chromium, Firefox and WebKit (its own computation, not the browser's accessibility tree): the table is named by its caption, and its header
cells are column and row headers. No screen reader has been used with it (see `KNOWN-ISSUES.md`).

## Not built

- Sorting or moving by dragging several rows or columns at once, and moving a cell on its own.
