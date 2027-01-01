// The live examples of examples/, for the tests: [{ file, id, module }], and every combination of an example's options.
import { readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const examplesDir = resolve(import.meta.dirname, "../examples");

export const loadExamples = () =>
  Promise.all(readdirSync(examplesDir).filter((f) => f.endsWith(".js")).sort().map(async (file) => ({ file: join(examplesDir, file), id: file.replace(/\.js$/, ""), module: await import(pathToFileURL(join(examplesDir, file)).href) })));

/** Every combination of the options' values, the defaults first. */
export const combinations = (options) =>
  options.reduce((all, option) => all.flatMap((values) => option.values.map((v) => ({ ...values, [option.name]: v.value }))), [{}]);
