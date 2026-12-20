// Makes the playground (playground/) into a folder that runs from files alone, with no network and no server of its own:
//   node tools/playground/build.mjs <out folder> [packages folder]
// The editor's script, its integrity value and the style sheets are copied from the rte-ui and rte-themes packages (the built ones in
// this repository, or the installed ones from a tarball: pass the folder that holds them), and the page gets the script's integrity value.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const here = resolve(import.meta.dirname, "../..");

/** Writes the playground into `out`. `packages` holds rte-ui and rte-themes folders (each with its dist and css). Returns the script's integrity value. */
export function buildPlayground(out, packages = join(here, "packages")) {
  const ui = join(packages, "rte-ui");
  const themes = join(packages, "rte-themes");
  const script = join(ui, "dist/standalone.js");
  const record = join(ui, "dist/standalone.integrity.json");
  for (const file of [script, record, join(ui, "css/base.css")]) if (!existsSync(file)) throw new Error(`${file} is missing: build the packages and the script-tag build first`);
  const { sri } = JSON.parse(readFileSync(record, "utf8"));
  if (!/^sha384-[A-Za-z0-9+/]+={0,2}$/.test(sri)) throw new Error("the integrity record has no sha384 value");
  mkdirSync(out, { recursive: true });
  cpSync(script, join(out, "standalone.js"));
  cpSync(join(ui, "css/base.css"), join(out, "base.css"));
  for (const name of ["light", "dark", "auto", "high-contrast", "density"]) cpSync(join(themes, "css", `${name}.css`), join(out, `${name}.css`));
  for (const name of ["playground.js", "playground.css"]) cpSync(join(here, "playground", name), join(out, name));
  writeFileSync(join(out, "index.html"), readFileSync(join(here, "playground/index.html"), "utf8").replace("__SRI__", sri));
  return sri;
}

if (import.meta.main) {
  const out = process.argv[2];
  if (!out) { console.error("usage: node tools/playground/build.mjs <out folder> [packages folder]"); process.exit(2); }
  console.log(`playground: ${resolve(out)} (script ${buildPlayground(resolve(out), process.argv[3] ? resolve(process.argv[3]) : undefined)})`);
}
