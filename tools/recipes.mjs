// The code in docs/recipes (roadmap 4.13): a fenced block whose first line of the fence says `js run` is run with Node, `js page` in a
// browser page, and the tests (tools/check-recipes.mjs, tools/browser-checks/recipes.mjs) add what each one has to show to the end of it.
// A block with another fence (plain `js`, `ts`, `html`, `css`) is shown, not run: it is a fragment of a block that is run, or output.
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

export const recipesDir = resolve(import.meta.dirname, "../docs/recipes");

/** Every block of every recipe: [{ recipe, mode: "run" | "page", id, code }]. The fence reads ```js run:id or ```js page:id. */
export function recipeBlocks() {
  const found = [];
  for (const file of readdirSync(recipesDir).filter((f) => f.endsWith(".md")).sort()) {
    const recipe = file.replace(/\.md$/, "");
    const text = readFileSync(join(recipesDir, file), "utf8");
    for (const m of text.matchAll(/^```(?:js|mjs|ts)\s+(run|page):([a-z0-9-]+)\n([\s\S]*?)^```$/gm)) found.push({ recipe, mode: m[1], id: m[2], code: m[3] });
  }
  return found;
}
