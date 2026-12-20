// Puts this repository's built packages over the @rathkit packages a starter installed from the registry, so the starter is checked
// against the code under test and not the last release. Run after the install, with copied (not linked) files:
//   node tools/starters/overlay.mjs <installed starter folder>
import { cpSync, existsSync, readdirSync, realpathSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";

const packages = resolve(import.meta.dirname, "../../packages");

/** Replaces each installed @rathkit package's files with the built ones. Returns the names it replaced. */
export function overlay(folder) {
  const scope = join(folder, "node_modules/@rathkit");
  const done = [];
  if (!existsSync(scope)) return done;
  for (const entry of readdirSync(scope)) {
    const source = join(packages, entry);
    if (!existsSync(join(source, "dist"))) continue;
    // The installed folder is a link into the project's own virtual store; what it points at holds copies of the files.
    const target = realpathSync(join(scope, entry));
    if (!target.startsWith(realpathSync(folder))) throw new Error(`${entry} is installed outside the starter (${target}): install with --config.package-import-method=copy`);
    for (const part of ["dist", "css"]) {
      rmSync(join(target, part), { recursive: true, force: true });
      if (existsSync(join(source, part))) cpSync(join(source, part), join(target, part), { recursive: true });
    }
    cpSync(join(source, "package.json"), join(target, "package.json"));
    done.push(entry);
  }
  return done;
}

if (import.meta.main) {
  const folder = process.argv[2];
  if (!folder) throw new Error("usage: node tools/starters/overlay.mjs <installed starter folder>");
  const done = overlay(resolve(folder));
  if (done.length === 0) throw new Error("the starter has no @rathkit package installed");
  console.log(`overlay: ${done.join(", ")} replaced with this build`);
}
