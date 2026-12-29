import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const dir = join(import.meta.dirname, "../.github/workflows");
const files = readdirSync(dir).filter((f) => f.endsWith(".yml"));
const text = (f) => readFileSync(join(dir, f), "utf8");

test("every action in every workflow is pinned to a commit", () => {
  assert.ok(files.length >= 3);
  for (const f of files) {
    for (const line of text(f).split("\n").filter((l) => /^\s*-?\s*uses:/.test(l))) {
      assert.match(line, /@[0-9a-f]{40}\b/, `${f}: ${line.trim()}`);
    }
  }
});

test("pnpm and Node are set up by pnpm/setup at the commit the repository allows, and the install is from the lockfile", () => {
  const pin = "pnpm/setup@a0881977cd8ea73b1ed212236c99ca10dcc80cf4";
  for (const f of ["ci.yml", "release.yml"]) {
    assert.ok(text(f).includes(pin), `${f} does not use ${pin}`);
    assert.match(text(f), /require-lockfile: true/, `${f} must install from the lockfile only`);
    assert.doesNotMatch(text(f), /pnpm install --frozen-lockfile\n/, `${f} installs twice`);
  }
  assert.doesNotMatch(text("ci.yml") + text("release.yml"), /pnpm\/action-setup/);
});

test("workflows use only actions the repository allows: GitHub's own, the one pnpm action, or the organization's shared attribution check", () => {
  const allowed = /^(actions|github)\/|^pnpm\/setup@a0881977cd8ea73b1ed212236c99ca10dcc80cf4$|^rathkit\/\.github\/\.github\/workflows\/no-ai-attribution\.yml@[0-9a-f]{40}$/;
  for (const f of files) {
    for (const line of text(f).split("\n").filter((l) => /^\s*-?\s*uses:/.test(l))) {
      const action = line.replace(/^\s*-?\s*uses:\s*/, "").trim();
      assert.match(action, allowed, `${f}: ${action} is not an action this repository allows (see Settings, Actions)`);
    }
  }
});

test("no workflow can see or use a stored npm token", () => {
  for (const f of files) {
    assert.doesNotMatch(text(f), /NPM_TOKEN|NODE_AUTH_TOKEN|secrets\.NPM/i, `${f} mentions an npm token`);
  }
});

test("the release workflow publishes only with provenance, only to next, only from the downloaded files, and asks for the OIDC permission in the jobs that need it", () => {
  const release = text("release.yml");
  const publishes = release.split("\n").filter((l) => /npm (stage )?publish/.test(l));
  assert.ok(publishes.length > 0);
  // Nothing goes live from CI: each version is staged, and the owner approves it with two-factor authentication.
  for (const line of publishes) assert.match(line, /npm stage publish/);
  for (const line of publishes) assert.match(line, /--provenance/);
  for (const line of publishes) assert.match(line, /--tag next/);
  assert.match(release, /sha256sum --check --strict SHA256SUMS/);
  assert.match(release, /vars\.NPM_PUBLISH == 'true'/, "publishing is off until the owner switches it on");
  assert.match(release, /--prerelease/);
  // The top-level permissions are read-only; `id-token: write` appears only inside jobs.
  const top = release.slice(0, release.indexOf("jobs:"));
  assert.doesNotMatch(top, /id-token: write|contents: write/);
});

test("the CI workflow never asks for more than read access", () => {
  assert.doesNotMatch(text("ci.yml"), /write/);
});

test("CI skips changes that only touch documentation, and keeps the browsers between runs", () => {
  const ci = text("ci.yml");
  assert.match(ci, /paths-ignore:/);
  // Branch protection requires the checks on a pull request, and a workflow that is skipped never reports them.
  assert.doesNotMatch(ci.slice(ci.indexOf("pull_request:"), ci.indexOf("permissions:")), /paths-ignore/);
  for (const path of ["*.md", "docs/**"]) assert.ok(ci.includes(`"${path}"`), path);
  // Nothing that changes how the editor builds or behaves may be ignored.
  assert.doesNotMatch(ci.slice(ci.indexOf("paths-ignore"), ci.indexOf("permissions:")), /packages|tools|\.github\/workflows|package\.json|\.ya?ml|\.mjs|\.ts/);
  assert.match(ci, /actions\/cache@[0-9a-f]{40}/);
  assert.match(ci, /hashFiles\('tools\/browser-checks\/pnpm-lock\.yaml'\)/);
});

test("the pull request checks a branch ruleset can require are named for what the ruleset lists", () => {
  // A required check matches a job's name, so the jobs are named dco and title, not by their keys.
  assert.match(text("dco.yml"), /commits:\n(?:.*\n)*?\s+name: dco\n/);
  assert.match(text("title.yml"), /title:\n\s+name: title\n/);
  const pattern = new RegExp(text("title.yml").match(/pattern='(.*)'/)?.[1]?.replace(/\[:upper:\]/g, "A-Z").replace(/\[:space:\]/g, "\\s") ?? "(?!)");
  for (const good of ["feat(tables): sort rows", "chore(release): 0.1.0", "docs!: break it", "fix: a. b"]) assert.match(good, pattern, good);
  for (const bad of ["Feat: x1", "feat: Upper", "feat: ends.", "feat(a b): x1", "update things", "feat:no space"]) assert.doesNotMatch(bad, pattern, bad);
});

test("every job runs on a runner image pinned to a version, never a -latest label", () => {
  for (const f of files) {
    // attribution.yml only calls the shared workflow, which names its own runner.
    if (f === "attribution.yml") {
      assert.doesNotMatch(text(f), /steps:|runs-on:/, `${f} must only call the shared workflow`);
      continue;
    }
    const labels = text(f).split("\n").filter((l) => /^\s*runs-on:/.test(l));
    assert.ok(labels.length > 0, `${f} has no runs-on`);
    // ci.yml may switch to the organization's runners, and then the image it falls back to is the pinned one.
    const pinned = /runs-on:\s*[a-z]+-\d+\.\d+\s*$/;
    const switched = /runs-on: \$\{\{ vars\.RUNS_ON == 'true' && format\('runs-on=\{0\}-[a-z-]+(-\{1\})?\/runner=[a-z]+\d+-[a-z\d-]+', github\.run_id(, strategy\.job-index)?\) \|\| '[a-z]+-\d+\.\d+' \}\}$/;
    for (const line of labels) assert.ok(pinned.test(line) || (f === "ci.yml" && switched.test(line)), `${f}: ${line.trim()}`);
  }
});

test("the compatibility check between releases runs in CI and in the release workflow, with the tags it compares against", () => {
  for (const f of ["ci.yml", "release.yml"]) {
    const t = text(f);
    assert.match(t, /- run: pnpm check:api\n/, `${f} does not run pnpm check:api`);
    assert.ok(t.indexOf("pnpm check:api") > t.indexOf("pnpm build"), `${f} runs check:api before the build`);
    assert.match(t.slice(0, t.indexOf("pnpm check:api")), /fetch-depth: 0\n\s+fetch-tags: true/, `${f} checks out without the tags`);
  }
});

test("the fuzzer runs briefly on every change and longer nightly, and the nightly job gives the property tests a random seed", () => {
  assert.match(text("ci.yml"), /node tools\/fuzz\/fuzz\.mjs --seconds (\d|1\d|2\d) /, "a short, bounded run in CI");
  const nightly = text("nightly.yml");
  assert.match(nightly, /schedule:/);
  assert.match(nightly, /node tools\/fuzz\/fuzz\.mjs --seconds \d+/);
  assert.match(nightly, /RTE_PROPERTY_SEED=\$seed/);
  assert.match(nightly, /permissions:\n\s+contents: read/);
  assert.match(nightly, /node tools\/check-reproducible\.mjs/, "the reproducible build check runs nightly");
  assert.doesNotMatch(nightly, /write/);
});

test("the benchmark gate runs the benchmark repository's container at the commit tools/bench.ref names, never a branch", () => {
  const ref = readFileSync(new URL("./bench.ref", import.meta.url), "utf8").trim();
  assert.match(ref, /^[0-9a-f]{40}$/, "tools/bench.ref must hold one full commit hash");
  const ci = text("ci.yml");
  assert.match(ci, /repository: rathkit\/rte-bench\n\s+ref: \$\{\{ steps\.ref\.outputs\.sha \}\}/);
  assert.match(ci, /tools\/bench\.ref/);
  assert.match(ci, /rte-bench\/container\/run\.sh gate --rte \. --base base --limits tools\/bench/);
});

test("the size check runs with the minifier tools/pack.ref pins, downloaded at its tag and verified against its checksum, in CI and release", () => {
  const ref = readFileSync(new URL("./pack.ref", import.meta.url), "utf8");
  assert.match(ref, /^tag v\d+\.\d+\.\d+\S*$/m);
  assert.match(ref, /^version \d+\.\d+\.\d+\S*$/m);
  assert.match(ref, /^sha256 linux-x64-gnu [0-9a-f]{64}$/m, "the checksum of the tarball CI downloads");
  for (const f of ["ci.yml", "release.yml"]) {
    const t = text(f);
    const install = t.indexOf("Install the pinned minifier");
    assert.ok(install > 0 && install < t.indexOf("pnpm check:size"), `${f} installs the minifier before the size check`);
    assert.match(t, /gh release download "\$tag" --repo rathkit\/pack/, f);
    assert.match(t, /sha256sum --check --strict/, f);
    assert.match(t, /echo "RTE_PACK=\$RUNNER_TEMP\/rkp\/rkp" >> "\$GITHUB_ENV"/, f);
  }
});

test("the tree-shaking check runs right after the size check, in CI and release, with the same pinned minifier", () => {
  for (const f of ["ci.yml", "release.yml"]) {
    assert.match(text(f), /- run: pnpm check:size\n(?:\s+#[^\n]*\n)*\s+- run: pnpm check:treeshake\n/, `${f} runs check:treeshake right after check:size`);
  }
});

test("the script-tag file is built with the pinned minifier before the packages are checked and packed, and the page check loads it", () => {
  for (const f of ["ci.yml", "release.yml"]) {
    const t = text(f);
    const build = t.indexOf("node tools/build-standalone.mjs\n");
    assert.ok(build > t.indexOf("Install the pinned minifier"), `${f} builds it after the minifier is installed`);
    assert.match(t, /node tools\/build-standalone\.mjs --check/, f);
    assert.ok(build < t.indexOf("pnpm check:packages"), `${f} builds it before check:packages`);
  }
  const ci = text("ci.yml");
  const browsers = ci.slice(ci.indexOf("  browsers:\n"));
  assert.ok(browsers.indexOf("Install the pinned minifier") > 0 && browsers.indexOf("node tools/build-standalone.mjs") > browsers.indexOf("Install the pinned minifier"), "the browsers job builds it");
  assert.ok(browsers.indexOf("node tools/build-standalone.mjs") < browsers.indexOf("tools/browser-checks/run.sh"), "before the browser checks run");
});
