// rte-migrate: reads stored HTML from files and folders, reports what the editor would do to it, and writes the cleaned HTML only when
// asked. See docs/MIGRATE.md.
import { mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { dirname, extname, join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import { compareProfiles, inspectHtml, type HtmlReport } from "./report.ts";

const PROFILES = ["strict", "standard", "loose"] as const;
type Profile = (typeof PROFILES)[number];

const USAGE = `rte-migrate: report what the editor would do to stored HTML, and write the cleaned HTML if you ask.

Usage: rte-migrate [options] <file or folder>...

  --profile <name>   strict, standard (default) or loose: how much the content policy keeps
  --compare          report every profile side by side instead of one
  --write            write the cleaned HTML over each file (the default only reports)
  --out <folder>     write cleaned copies into <folder>, keeping each file's place, instead of over the files (implies --write)
  --backup           with --write, keep each original as <name>.orig
  --list <file>      also read paths from <file>, one per line
  --ext <list>       file extensions to read in folders, default .html,.htm
  --json             print the report as JSON
  --check            exit with 1 when any file would change (for a build that keeps stored HTML in the repository)
  --help             this text

A file the editor cannot read as a whole (too long for the profile, or unreadable) is never written. Nothing is written without --write or --out.
`;

/** Where the tool's output goes, so it can be tested. */
export interface MigrateIo {
  readonly out: (text: string) => void;
  readonly err: (text: string) => void;
  readonly cwd: string;
}

interface Row {
  readonly path: string;
  readonly status: "unchanged" | "changed" | "lossy" | "unreadable" | "error";
  readonly report?: HtmlReport;
  readonly reports?: Readonly<Record<Profile, HtmlReport>>;
  readonly message?: string;
  readonly wrote?: string;
}

function walk(path: string, exts: ReadonlySet<string>, out: string[]): void {
  const info = statSync(path);
  if (info.isDirectory()) {
    for (const name of readdirSync(path).sort()) {
      if (name === "node_modules" || name.startsWith(".")) continue;
      walk(join(path, name), exts, out);
    }
  } else if (exts.has(extname(path).toLowerCase())) out.push(path);
}

const total = (table: Readonly<Record<string, number>>): number => Object.values(table).reduce((sum, n) => sum + n, 0);
const list = (table: Readonly<Record<string, number>>): string =>
  Object.entries(table).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([name, n]) => `${name} x${n}`).join(", ");

function describe(report: HtmlReport): string[] {
  const lines: string[] = [];
  for (const [label, table] of [["elements", report.elements], ["attributes", report.attributes], ["style properties", report.styles], ["links", report.links], ["images", report.images]] as const) {
    if (total(table) > 0) lines.push(`    ${label} gone: ${list(table)}`);
  }
  if (report.lostWordCount > 0) lines.push(`    text lost: ${report.lostWordCount} word${report.lostWordCount === 1 ? "" : "s"} (${report.lostWords.slice(0, 8).join(" ")}${report.lostWordCount > 8 ? " ..." : ""})`);
  return lines;
}

/** Runs the tool. Returns the exit code: 0 done, 1 something to say (see --check, or an error), 2 used wrongly. */
export function runMigrate(argv: readonly string[], io: MigrateIo): number {
  let parsed;
  try {
    parsed = parseArgs({
      args: [...argv],
      allowPositionals: true,
      options: {
        profile: { type: "string" }, compare: { type: "boolean" }, write: { type: "boolean" }, out: { type: "string" }, backup: { type: "boolean" },
        list: { type: "string" }, ext: { type: "string" }, json: { type: "boolean" }, check: { type: "boolean" }, help: { type: "boolean" },
      },
    });
  } catch (error) {
    io.err(`${error instanceof Error ? error.message : String(error)}\n\n${USAGE}`);
    return 2;
  }
  const { values, positionals } = parsed;
  if (values.help) {
    io.out(USAGE);
    return 0;
  }
  const profile = (values.profile ?? "standard") as Profile;
  if (!PROFILES.includes(profile)) {
    io.err(`--profile must be strict, standard or loose, not "${profile}"\n`);
    return 2;
  }
  if (values.compare && (values.write || values.out)) {
    io.err("--compare only reports: it cannot be used with --write or --out\n");
    return 2;
  }
  const exts = new Set((values.ext ?? ".html,.htm").split(",").map((e) => (e.startsWith(".") ? e : `.${e}`).toLowerCase()));
  const given = [...positionals];
  try {
    if (values.list) for (const line of readFileSync(resolve(io.cwd, values.list), "utf8").split(/\r?\n/)) if (line.trim() !== "") given.push(line.trim());
  } catch (error) {
    io.err(`--list could not be read: ${error instanceof Error ? error.message : String(error)}\n`);
    return 2;
  }
  if (given.length === 0) {
    io.err(`Name at least one file or folder.\n\n${USAGE}`);
    return 2;
  }

  const files: { path: string; root: string }[] = [];
  const rows: Row[] = [];
  for (const arg of given) {
    const path = resolve(io.cwd, arg);
    try {
      const found: string[] = [];
      const isDir = statSync(path).isDirectory();
      walk(path, isDir ? exts : new Set([extname(path).toLowerCase()]), found);
      for (const file of found) files.push({ path: file, root: isDir ? path : dirname(path) });
    } catch (error) {
      rows.push({ path, status: "error", message: error instanceof Error ? error.message : String(error) });
    }
  }

  const writing = Boolean(values.write || values.out);
  const outRoot = values.out ? resolve(io.cwd, values.out) : undefined;
  for (const { path, root } of files) {
    let html: string;
    try {
      html = readFileSync(path, "utf8").replace(/^\uFEFF/, "");
    } catch (error) {
      rows.push({ path, status: "error", message: error instanceof Error ? error.message : String(error) });
      continue;
    }
    if (values.compare) {
      rows.push({ path, status: "changed", reports: compareProfiles(html) });
      continue;
    }
    const report = inspectHtml(html, { content: { profile } });
    if (report.error) {
      rows.push({ path, status: "unreadable", report, message: report.error });
      continue;
    }
    const status = !report.changed ? "unchanged" : report.lostWordCount > 0 || total(report.images) > 0 ? "lossy" : "changed";
    let wrote: string | undefined;
    if (writing && report.changed) {
      const target = outRoot ? join(outRoot, relative(root, path)) : path;
      try {
        mkdirSync(dirname(target), { recursive: true });
        if (values.backup && !outRoot) writeFileSync(`${path}.orig`, html);
        const temp = `${target}.rte-migrate.tmp`;
        writeFileSync(temp, report.output);
        renameSync(temp, target);
        wrote = target;
      } catch (error) {
        rows.push({ path, status: "error", report, message: error instanceof Error ? error.message : String(error) });
        continue;
      }
    }
    rows.push({ path, status, report, ...(wrote ? { wrote } : {}) });
  }

  const shown = (p: string): string => relative(io.cwd, p) || p;
  if (values.json) {
    io.out(`${JSON.stringify({ profile: values.compare ? "compare" : profile, written: writing, files: rows.map((r) => ({ ...r, path: shown(r.path), ...(r.report ? { report: { ...r.report, output: undefined } } : {}), ...(r.reports ? { reports: Object.fromEntries(Object.entries(r.reports).map(([k, v]) => [k, { ...v, output: undefined }])) } : {}) })) }, null, 2)}\n`);
  } else {
    for (const row of rows) {
      if (row.reports) {
        io.out(`${shown(row.path)}\n`);
        for (const name of PROFILES) {
          const r = row.reports[name];
          io.out(`  ${name.padEnd(8)} ${r.error ? "unreadable" : r.lossless ? "nothing gone" : `${total(r.elements)} elements, ${total(r.attributes)} attributes, ${total(r.styles)} style properties, ${total(r.links) + total(r.images)} addresses gone, ${r.lostWordCount} words lost`}\n`);
          if (!r.lossless && !r.error) for (const line of describe(r)) io.out(`  ${line}\n`);
        }
        continue;
      }
      const note = row.wrote ? ` -> ${shown(row.wrote)}` : "";
      io.out(`${row.status.padEnd(10)} ${shown(row.path)}${note}${row.message ? `: ${row.message}` : ""}\n`);
      if (row.report && row.status !== "unchanged") for (const line of describe(row.report)) io.out(`${line}\n`);
    }
    const count = (s: Row["status"]): number => rows.filter((r) => r.status === s).length;
    if (values.compare) io.out(`\n${rows.length} file${rows.length === 1 ? "" : "s"} compared.\n`);
    else {
      io.out(`\n${rows.length} file${rows.length === 1 ? "" : "s"}: ${count("unchanged")} unchanged, ${count("changed")} would change (text and images kept), ${count("lossy")} would lose text or images, ${count("unreadable")} unreadable, ${count("error")} errors.\n`);
      if (!writing && rows.some((r) => r.status === "changed" || r.status === "lossy")) io.out("Nothing was written. Add --write (or --out <folder>) to write the cleaned HTML.\n");
    }
  }
  if (rows.some((r) => r.status === "error" || r.status === "unreadable")) return 1;
  if (values.check && rows.some((r) => r.status === "changed" || r.status === "lossy")) return 1;
  return 0;
}
