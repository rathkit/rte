// Runs the examples in the API reference (roadmap 4.12): every `@example` in a doc comment of the built type files is written to a file and run
// with Node, with the packages resolved the way an install resolves them, and fails if it throws. The examples use `node:assert`, so an example
// that stops being true fails here, and the reference never shows code that does not run. (The examples of the packages that need a browser
// are the README examples, which the framework checks run in three engines.)
//   node tools/api-examples.mjs      (pnpm build first)
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseDoc } from "./api-reference.mjs";

const root = resolve(import.meta.dirname, "..");
const packages = join(root, "packages");

/** Every @example in the built type files: [{ file, code }]. */
export function examples() {
  const found = [];
  for (const dir of readdirSync(packages).sort()) {
    const dist = join(packages, dir, "dist");
    let files;
    try {
      files = readdirSync(dist, { recursive: true }).filter((f) => typeof f === "string" && f.endsWith(".d.ts")).sort();
    } catch {
      continue;
    }
    for (const f of files) {
      const text = readFileSync(join(dist, f), "utf8");
      for (const m of text.matchAll(/\/\*\*((?:(?!\*\/)[\s\S])*)\*\//g)) {
        const body = m[1].split("\n").map((l) => l.replace(/^\s*\* ?/, "")).join("\n");
        if (!body.includes("@example")) continue;
        for (const code of parseDoc(body.trim()).examples) found.push({ file: `${dir}/dist/${f}`, code });
      }
    }
  }
  return found;
}

if (import.meta.main) {
  const list = examples();
  if (list.length < 10) {
    console.error(`api examples: only ${list.length} found: the reference promises examples that run`);
    process.exit(1);
  }
  const work = mkdtempSync(join(tmpdir(), "rte-examples-"));
  try {
    mkdirSync(join(work, "node_modules/@rathkit"), { recursive: true });
    for (const dir of readdirSync(packages)) symlinkSync(join(packages, dir), join(work, "node_modules/@rathkit", dir));
    writeFileSync(join(work, "package.json"), '{ "type": "module" }\n');
    let failed = 0;
    list.forEach(({ file, code }, i) => {
      const script = join(work, `example-${i}.mts`);
      writeFileSync(script, `${code}\n`);
      try {
        execFileSync(process.execPath, [script], { cwd: work, stdio: ["ignore", "pipe", "pipe"], encoding: "utf8" });
      } catch (error) {
        failed++;
        console.error(`example ${i} from ${file} failed:\n${code}\n${String(error.stderr ?? error).split("\n").slice(0, 8).join("\n")}\n`);
      }
    });
    if (failed) process.exit(1);
    console.log(`api examples: ${list.length} run, all passed`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}
