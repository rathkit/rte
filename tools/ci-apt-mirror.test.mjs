import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { test } from "node:test";

const script = join(import.meta.dirname, "ci-apt-mirror.sh");
const regional = [
  "http://us-east-1.ec2.archive.ubuntu.com/ubuntu/\tpriority:1",
  "https://archive.ubuntu.com/ubuntu/\tpriority:2",
  "https://security.ubuntu.com/ubuntu/\tpriority:3",
  "",
].join("\n");

// Runs `--avoid-regional` against a made-up mirror list, with a curl that reports a given speed for each host.
const run = (list, speeds) => {
  const dir = mkdtempSync(join(tmpdir(), "apt-mirror-"));
  try {
    const file = join(dir, "apt-mirrors.txt");
    writeFileSync(file, list);
    const cases = Object.entries(speeds).map(([host, speed]) => `  *//${host}/*) printf '%s' ${speed} ;;`);
    writeFileSync(join(dir, "curl"), ['#!/usr/bin/env bash', 'case "${@: -1}" in', ...cases, "  *) exit 28 ;;", "esac", ""].join("\n"));
    chmodSync(join(dir, "curl"), 0o755);
    const output = execFileSync("bash", [script, "--avoid-regional"], {
      encoding: "utf8", env: { ...process.env, APT_MIRRORS_FILE: file, PATH: `${dir}${delimiter}${process.env.PATH}` },
    });
    return { output, list: readFileSync(file, "utf8") };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

test("a regional cloud mirror is replaced by whichever other Ubuntu mirror downloads fastest", () => {
  const { list } = run(regional, { "archive.ubuntu.com": 14000, "azure.archive.ubuntu.com": 4000000 });
  assert.equal(list, regional.replace("us-east-1.ec2.archive.ubuntu.com", "azure.archive.ubuntu.com"));
});

test("when no other mirror answers, the main archive is used, since the regional one has already failed", () => {
  const { list } = run(regional, {});
  assert.equal(list, regional.replace("us-east-1.ec2.archive.ubuntu.com", "archive.ubuntu.com"));
});

test("a list without a regional mirror is left alone", () => {
  const azure = "http://azure.archive.ubuntu.com/ubuntu/\tpriority:1\n";
  const { list, output } = run(azure, { "archive.ubuntu.com": 5 });
  assert.equal(list, azure);
  assert.match(output, /no regional mirror/);
});

test("the CI browser installs switch mirrors between their two tries", () => {
  const ci = readFileSync(join(import.meta.dirname, "../.github/workflows/ci.yml"), "utf8");
  const switches = ci.match(/did not finish"\n(?:.*\n){0,2}?\s+bash "\$GITHUB_WORKSPACE\/tools\/ci-apt-mirror\.sh" --avoid-regional\n/g) ?? [];
  assert.equal(switches.length, 2);
});
