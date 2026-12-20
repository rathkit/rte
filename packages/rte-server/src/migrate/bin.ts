#!/usr/bin/env node
// The `rte-migrate` command. The tool itself is in cli.ts.
import { runMigrate } from "./cli.ts";

process.exitCode = runMigrate(process.argv.slice(2), {
  out: (text) => void process.stdout.write(text),
  err: (text) => void process.stderr.write(text),
  cwd: process.cwd(),
});
