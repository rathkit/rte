// @rathkit/rte-core/tables: tables as a plugin.
import { tables as engineOnly, type TablesOptions } from "./plugin.ts";
import type { Plugin } from "../plugin.ts";
import { tablesView } from "./view.ts";

export type { TablesOptions };
/**
 * The tables plugin, with the part that draws table handles in a browser. (`./plugin.ts` is the same without it.)
 *
 * @example
 * ```ts
 * import { createEngine, exportHtml, importHtml } from "@rathkit/rte-core";
 * import { tables } from "@rathkit/rte-core/tables";
 * import assert from "node:assert/strict";
 *
 * const engine = createEngine({ doc: importHtml("<p>x</p>") });
 * engine.use(tables());
 * assert.equal(engine.commands.run("table.insert", { rows: 2, cols: 2 }), true);
 * assert.match(exportHtml(engine.document), /^<p>x<\/p><table><tbody><tr><td><\/td><td><\/td><\/tr><tr><td><\/td><td><\/td><\/tr><\/tbody><\/table>/);
 * ```
 */
export const tables = (options?: TablesOptions): Plugin => ({ ...engineOnly(options), view: tablesView });
export { BORDER_PRESETS, borderPreset, cellBackground, cellBorderPreset, rowHeight, setCellBackground, setCellBorder, setRowHeight, columnWidth, setColumnWidth, canMerge, canSplit, deleteColumn, deleteRow, deleteTable, hasHeaderRow, inTable, insertColumn, insertRow, insertTable, makeTable, mergeCells, moveToCell, splitCell, toggleHeaderRow, type InsertTableOptions, cellAlign, cellVerticalAlign, equalizeWidths, hasHeaderColumn, setCellAlign, setCellVerticalAlign, setTableProperties, tableProperties, toggleHeaderColumn, type TableProperties } from "./tables.ts";
