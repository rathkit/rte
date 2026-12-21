// Scans the shipped zone for words that must never appear in it (the private project plan).
// The word list is NOT stored in the repo. It comes from the RATHKIT_DENYLIST environment variable
// (comma or newline separated), set from CI secrets. Names that compatibility packages may use come
// from RATHKIT_DENYLIST_COMPAT_ALLOW in the same format. They pass in any file under packages/rte-compat-*;
// everywhere else only a package name made of them (rte-compat-<name>) passes. Both modes apply the same
// rules (CONTRIBUTING.md, "Naming other products").
//   node tools/check-denylist.mjs            the files now
//   node tools/check-denylist.mjs --history  every commit on every branch and tag: messages, author names and every added line and path
// (the second is for the day before a repository is made public, when history becomes public too).
// History cannot be rewritten once it is published, so a match there that was looked at and is harmless is listed in
// tools/denylist-history-skip.txt as <commit>:<file>, copied from the report. Only the lines that commit added to that file are
// skipped; paths, messages, other commits and the files as they are now are still checked.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const split = (value) =>
  (value ?? "")
    .split(/[,\n]/)
    .map((word) => word.trim().toLowerCase())
    .filter(Boolean);

const denied = split(process.env.RATHKIT_DENYLIST);
const compatAllowed = new Set(split(process.env.RATHKIT_DENYLIST_COMPAT_ALLOW));

if (denied.length === 0) {
  if (process.env.CI) {
    console.error("denylist: RATHKIT_DENYLIST is not set; refusing to pass in CI");
    process.exit(1);
  }
  console.warn("denylist: RATHKIT_DENYLIST is not set, skipping (CI will fail without it)");
  process.exit(0);
}

// A whole package name: "rte-compat-<name>", not the end of a longer word.
const PACKAGE_NAME = /(?<![a-z0-9])compat-[a-z0-9]+(?:-[a-z0-9]+)*/g;
const withoutPackageNames = (text) =>
  text.replace(PACKAGE_NAME, (name) => (denied.every((word) => compatAllowed.has(word) || !name.includes(word)) ? " " : name));
const deniedInCompat = denied.filter((word) => !compatAllowed.has(word));
// Whether text found in `file` (or in no file, for a commit message) holds a word that may not be there.
const holdsDenied = (text, file = "") => {
  // The compatibility packages, and the pages of the API reference written from them, may name the products they move a page off.
  const inCompat = file.startsWith("packages/rte-compat-") || file.startsWith("docs/api/rte-compat-");
  const checked = inCompat ? text.toLowerCase() : withoutPackageNames(text.toLowerCase());
  return (inCompat ? deniedInCompat : denied).some((word) => checked.includes(word));
};
// Integrity hashes are random base64, so short words match them by chance.
const withoutHashes = (line) => line.replace(/sha\d+-[a-z0-9+/=]+/gi, "");

if (process.argv.includes("--history")) {
  const hits = [];
  const git = (args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 1 << 30 });
  // Messages and who wrote them.
  for (const record of git(["log", "--all", "--format=%H%x00%an%x00%ae%x00%cn%x00%B%x01"]).split("\x01")) {
    const [hash, ...rest] = record.trim().split("\x00");
    if (hash && holdsDenied(withoutHashes(rest.join("\n")))) hits.push(`${hash.slice(0, 10)} (message or author)`);
  }
  // Every line any commit added, and every path any commit touched.
  let commit = "";
  let file = "";
  for (const line of git(["log", "--all", "-p", "-U0", "--no-color", "--no-renames", "--format=@@@%H"]).split("\n")) {
    if (line.startsWith("@@@")) { commit = line.slice(3, 13); continue; }
    if (line.startsWith("diff --git ")) {
      file = line.slice(line.indexOf(" b/") + 3);
      if (holdsDenied(file, file)) hits.push(`${commit}:${file} (path)`);
      continue;
    }
    if (line.startsWith("+") && !line.startsWith("+++") && holdsDenied(withoutHashes(line), file)) hits.push(`${commit}:${file}`);
  }
  const skipFile = "tools/denylist-history-skip.txt";
  const listed = new Set(
    (existsSync(skipFile) ? readFileSync(skipFile, "utf8") : "")
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#")),
  );
  const found = [...new Set(hits)];
  const unique = found.filter((hit) => !listed.has(hit));
  const skipped = found.length - unique.length;
  const note = skipped > 0 ? ` (${skipped} known false positive${skipped === 1 ? "" : "s"} skipped)` : "";
  if (unique.length > 0) {
    console.error(`denylist (history): ${unique.length} hit(s)${note}. Words are not printed; see commits and files:\n${unique.join("\n")}`);
    process.exit(1);
  }
  console.log(`denylist (history): ok${note}`);
  process.exit(0);
}

const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
  encoding: "utf8",
})
  .split("\0")
  .filter(Boolean);

const hits = [];
for (const file of files) {
  let text;
  try {
    text = readFileSync(file, "utf8");
  } catch {
    continue;
  }
  if (text.includes("\0")) continue;
  [file, ...text.split("\n").map(withoutHashes)].forEach((line, index) => {
    if (holdsDenied(line, file)) hits.push(index === 0 ? `${file} (path)` : `${file}:${index}`);
  });
}

if (hits.length > 0) {
  console.error(`denylist: ${hits.length} hit(s). Words are not printed; see locations:\n${hits.join("\n")}`);
  process.exit(1);
}
console.log("denylist: ok");
