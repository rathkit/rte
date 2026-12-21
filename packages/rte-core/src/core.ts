// Creates an engine with the standard commands and keys, ready to use without any DOM. Lists, images and the other optional
// parts come as plugins: see `@rathkit/rte-core/lists` and the other entry points.
import { coreCommands, coreItems, coreKeys } from "./commands-core.ts";
import { Engine, type EngineOptions } from "./engine.ts";

/**
 * Makes an editor without a page, with the standard commands, keys and interface items. Lists, tables and the other optional parts are plugins.
 *
 * @example
 * ```ts
 * import { createEngine, exportHtml, importHtml } from "@rathkit/rte-core";
 * import assert from "node:assert/strict";
 *
 * const engine = createEngine({ doc: importHtml("<p>Hello</p>") });
 * engine.setSelection({ anchor: { path: [0], offset: 0 }, focus: { path: [0], offset: 5 } });
 * assert.equal(engine.commands.run("format.bold"), true);
 * assert.equal(exportHtml(engine.document), "<p><strong>Hello</strong></p>");
 * ```
 */
export function createEngine(options: EngineOptions = {}): Engine {
  const engine = new Engine(options);
  for (const command of coreCommands()) engine.commands.register(command);
  for (const key of coreKeys) engine.keymap.add(key);
  for (const [slot, item] of coreItems()) engine.ui.add(slot, item);
  return engine;
}
