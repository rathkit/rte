# Releasing

How a release is made, what an alpha promises, and the steps only the owner can do. Nothing here publishes by itself: the release workflow builds, checks, lists and signs on every version tag, and publishes to npm only when the repository variable `NPM_PUBLISH` is `true`.

## Versions and tags

- All the packages are released together under one version, and a release is a git tag `v<version>`.
- The first release is `0.1.0-alpha.0`. Later alphas count up (`0.1.0-alpha.1`), then betas and release candidates if there are any, then `0.1.0`.
- **Every release while the project is in alpha or beta goes to the `next` dist-tag. None goes to `latest`.** `publishConfig.tag` is `next` in every package, `tools/check-release.mjs` refuses any tag that is not an alpha, beta or rc, and `pnpm check:packages` fails on a package that is not an alpha or beta version or does not name `next`. Installing `@rathkit/rte-core` with no tag therefore gets nothing until a stable release exists; to try a pre-release, ask for it: `npm install @rathkit/rte-core@next`.
- Packages ask each other for the release they were built with or a later one below the next minor (`>=0.1.0-alpha.0 <0.2.0`): a prerelease range has to name its starting point, or npm will not match prereleases.

### Semantic versioning in 0.x

- Before 1.0, a **minor** version (0.1 to 0.2) may break anything. A **patch** version (0.1.0 to 0.1.1) does not break documented behavior. Each prerelease number (`alpha.1`) may break anything.
- Every breaking change, and every change in what is checked, is written in `CHANGELOG.md` under that release.
- At 1.0 the usual rules apply: breaking changes only in a major version, and the plugin API version (`PLUGIN_API_VERSION`) moves with them.

### The compatibility check between releases

`pnpm check:api` (`tools/check-api.mjs`, after `pnpm build`) compares what every package exports now with what the last release exported, and fails on a break that is not listed. It runs in CI on every change and in the release workflow on the tag.

- **The last release** is the nearest version tag the current commit builds on, not counting a tag on the commit itself, so on a release tag it is the release before. `--base <tag>` names another one. Its surface is the export list it shipped with (`tools/exports.snapshot.txt` at that tag), so nothing is rebuilt.
- **A break** is an entry point that is gone, a name that is gone from an entry point, or a value that is now only a type. New entry points and names are not breaks.
- **Accepting a break** is one line in `tools/api-breaks.txt`: the release it breaks from, the entry point, the name (or `*` for the whole entry point) and why, such as `v0.3.0-beta.0 @rathkit/rte-core oldName replaced by newName`. The break also goes in the changelog. A line applies only while that release is the last one, so the list empties itself, and a listed break that did not happen fails, so the list stays true.
- **Not seen:** a changed signature under the same name (a new required parameter, a narrower type, a removed option). The check compares names and kinds, from the lists the releases shipped with; signatures would need the type files of the old release, and that is left for later. Review a changed signature by hand and write it in the changelog.

### The plugin API

Every member of the plugin API (what a plugin is, what the host hands it, and what it hands back) is marked `stable` or `experimental` in `tools/plugin-api.txt`, and `docs/PLUGINS.md` shows the marks. `pnpm check:plugin-api` fails when a built type, that file or the table differs, so a change of shape is always a reviewed change. A new member starts as `experimental`.

- **Experimental** members can change or go in any release, with a line in the changelog. Nothing in `check:api` holds them.
- **Stable** members keep their shape. `pnpm check:api` compares the list with the one the last release shipped with, and fails when a stable member is gone, changed, or made experimental, unless `tools/api-breaks.txt` accepts it (entry point `plugin-api`, the name written `PluginHost.command`). Before 1.0 that is allowed in a minor release only, with the change in the changelog. From 1.0 it is allowed in a major release only.
- **`PLUGIN_API_VERSION`** is one whole number. It goes up by one in the release that accepts a break to a stable member, and in no other: adding a member, changing an experimental one, or fixing a defect does not move it. A plugin says which versions it works with (`api: ">=1 <2"`), so a plugin that only uses stable members keeps working until the number moves.
- **What the list does not see:** a member's shape is its own declaration with the names of other types in it. A change inside such a type (a new required field of a block, a changed command context) is not caught by this check; the document model, commands and events are covered by the stability policy for the options, events and commands (below), and a review of such a change says so in the changelog.
- **Making a member stable** is a one-word change in `tools/plugin-api.txt`, made once a plugin outside the repository, or a second use inside it, has shown the member does what it should. Marking one experimental again is a break.

### Stability of the options, events, commands and tokens

What a page can rely on is listed in `tools/stability.txt` and shown in `docs/STABILITY.md`: the options `createEditor` takes, the events the editor reports, the events the element sends, every command name, the warning codes, and the CSS tokens. Each name is `stable` or `experimental`, and `pnpm check:stability` fails when the built packages, the list or the page differ. A new name starts as `experimental`.

- **Experimental** names can change or go in any release, with a line in the changelog.
- **Stable** names are the 1.0 promise, and until 1.0 they change only in a minor release, never in a patch. Removing one, renaming one, changing its type to one that accepts less, changing what a command takes or what an event carries, and changing the default of an option are all breaks. Adding an option, an event, a command or a token is not, and neither is accepting more than before.
- **How a break is announced.** (1) `pnpm check:api` fails on a stable name that is gone, changed or made experimental until `tools/api-breaks.txt` lists it (entry point `stability`, for example `v0.9.0-beta.0 stability Option.maxLength now counts characters, not UTF-16 units`), so it cannot go out by accident. (2) The changelog of the release has it under its own heading, with what to write instead. (3) Where the old name can still work, it is kept for one release as a deprecated alias that reports a warning once, and the release after that removes it; the changelog says so in the first release. From 1.0 a break is allowed only in a major release, after at least one minor release that carried the deprecation.
- **What the check does not see:** the shape of an option is its own declaration with the names of other types in it; a command is its name, so what it takes is held by `docs/COMMANDS.md` and its tests; an event is its declared payload. A change in any of those goes in the changelog by hand, and a reviewer asks for the entry.
- **Making a name stable** is a one-word change in `tools/stability.txt`, made when the name has been used in a release and has not changed since. Making a stable name experimental again is a break.
- **The plugin API** has its own list and rule, above.

### Support, deprecation and version policy

What is promised about versions once the editor is 1.0, and how the beta behaves until then. The words "stable" and "experimental" are the ones in the stability lists above; the sentence "a release" means a version tag.

**Versions.** From 1.0 the editor follows semantic versioning. All the packages are released together under one version, and the version number says what a release may do:

- A **patch** (1.2.3 to 1.2.4) fixes defects and nothing else. It does not add a name, remove or change a stable one, change a default, or raise the support window. It may change the HTML the editor writes only where that output was wrong (a character that was not escaped, markup that did not match the document), and the changelog says so. It may carry a security fix.
- A **minor** (1.2 to 1.3) adds: new names, new commands, new options, new plugins, and changes to what is experimental. It may deprecate a stable name. It may move the browser support window up by one major version of each browser, and the oldest Node version it tests, when that Node version has reached its end of life; the changelog of the release before says it will. It never removes or changes a stable name.
- A **major** (1.x to 2.0) is the only release that removes or changes a stable name, a stable plugin member or a default, and only for what a minor release deprecated at least six months before. The plugin API version (`PLUGIN_API_VERSION`) goes up in the same release when a stable plugin member changed.

Before 1.0 the rules of "Semantic versioning in 0.x" apply: a minor may break, a patch does not, and what is stable is announced the way the stability section says.

**What is supported.** One line of releases gets fixes at a time, and a second gets security fixes:

- The **latest minor of the current major** gets every fix: defects, security, and browser changes inside the support window.
- The **previous major** gets security fixes, and fixes for a defect that makes it unusable in a browser inside the support window, for twelve months after the release of the next major's `.0`. After that it gets nothing.
- Nothing older is supported, and a pre-release (alpha, beta, release candidate) is supported until the next pre-release or the stable release of its line is out. Before 1.0, only the latest release is supported.

A fix is made on `main` first, then taken to each supported line as a patch release of that line. A fix for a supported line is not held for the next minor.

**Deprecation.** A stable name, option, command or event is removed only after it was deprecated, and the deprecation is announced in every place a person could meet it:

1. The changelog of the release that deprecates it, under its own heading, with what to use instead and the release that removes it.
2. A doc comment `@deprecated` on the name, which editors show where it is used, and a line in the page that documents it.
3. A `deprecated` warning on the editor's `onWarning` channel, once when the editor is set up and never for the same use again, with a message that names the replacement (see `docs/ERRORS.md`). The thing keeps working.
4. The earliest removal is the next major, and not before six months after the release that deprecated it. Before 1.0 it is the minor after the deprecating one.

A deprecated name that is removed is a break and is listed in `tools/api-breaks.txt` the way any other is.

**Security fixes.** Reports go to the private channel in the [organization security policy](https://github.com/rathkit/.github/blob/main/SECURITY.md) (private vulnerability reporting on the repository) and are not discussed in the open until a fix is out. A fix is released as a patch of every supported line at once, with the changelog and a GitHub security advisory that names the versions affected and the version that fixes it. A fix that needs a behavior change, such as refusing an address scheme, is a patch, and it is described as a security fix rather than hidden in a list of changes. Releases keep the signatures and provenance described in `docs/VERIFY.md`, so a fixed release can be checked like any other.

**What does not change under these rules.** The supported browsers and Node versions are the ones in `docs/SUPPORT.md`, and what is checked there is checked on every change. A browser that leaves the support window stops being tested in a minor release, with a note one release before. The packages have no runtime dependencies, so a fix in one is not waiting on another project.

### What "alpha" promises

It promises that the packages install with nothing else (no runtime dependencies, nothing that runs on install, nothing stored, no requests), that what is checked in `docs/SUPPORT.md` is checked on every change, and that the release can be verified (`docs/VERIFY.md`). It does not promise stable APIs, stable HTML output for every edge case, support for any browser beyond those listed, or that anyone should build on it yet. The word "alpha" is in every package's README and version.

### What "beta" promises

The first beta is `0.2.0-beta.0`. Everything an alpha promises still holds (nothing else to install, nothing that runs on install, the checks in `docs/SUPPORT.md` on every change, a release that can be verified), and a beta adds what the 0.2.0-beta.0 milestone built: a benchmark suite with a stated method that runs in its own repository (`rathkit/rte-bench`), numeric size and speed budgets kept by CI gates, and memory and leak tests, all described in `docs/MEASUREMENTS.md`. It still does not promise stable APIs or output, and it still goes to `next` only: the move to `latest` waits for the stable release. Moving from alpha to beta is made with an explicit version (`pnpm exec nx release 0.2.0-beta.0 --skip-publish`), because Nx makes the next prerelease of the current line on its own and leaving a line is a decision.

## Making a release

`CHANGELOG.md` has no title: Nx Release always writes the newest section at the very top of the file, so a title there would end up in the middle. It is written newest first, and every release says which dist-tag it went to.

Versions, the changelog, the release commit and the tag are made by [Nx Release](https://nx.dev/features/manage-releases), configured under `release` in `nx.json`: all the packages in one fixed group, tags like `v0.1.0-alpha.1`, a version and a changelog worked out from the Conventional Commits since the last tag. Nx's own version code for npm packages comes from the `@nx/js` plugin, which brings a large dependency tree and does not work with the TypeScript 7 this repository uses, so `tools/release/version-actions.cjs` (about 60 lines, tested) does the same for plain npm packages: it writes `version`, and keeps the range each package asks of its siblings at "this release or later, below the next minor". Nx is a development tool and does not touch the shipped packages.

**Every release after the first:**

1. `pnpm release:dry` shows what would change: the new version in each package, the peer ranges, the changelog entry. Nothing is written.
2. `pnpm release` (that is, `nx release --skip-publish`) works out the version from the Conventional Commits since the last tag, bumps every package to it, adds the entry to `CHANGELOG.md`, and makes one commit (`chore(release): <version>`) and the tag `v<version>`. It never publishes (`--skip-publish`): publishing is the workflow's.
3. Read the entry and the diff (Nx writes the entry from the last tag of the same prerelease line, so after a move from alpha to beta it lists the whole history: write the entry with `nx release changelog <version> --from <last tag>` instead, with the `release.git` block taken out of `nx.json` for that one command); edit `CHANGELOG.md` and amend the release commit if the notes need words that commit subjects do not give.
4. `pnpm check:release v<version>` (tag, packages and changelog agree; refuses a tag that is not an alpha, beta or rc), then push the commit and the tag: `git push --follow-tags`.
5. The `release` workflow runs on the tag: the full set of checks (including the check of what would be published, with the oldest supported Node), then it packs a tarball for each package, writes `SHA256SUMS` and a software bill of materials for each package (CycloneDX, zero runtime components, made by `tools/make-sbom.mjs`), signs `SHA256SUMS` with Sigstore (keyless), and creates a GitHub pre-release with all of it and the notes (the changelog entry for the version).
6. The `publish` job (only when `NPM_PUBLISH` is `true`) checks the downloaded files against `SHA256SUMS` and stages exactly those tarballs with provenance, access public and the `next` tag (`npm stage publish`), through npm trusted publishing: no npm token is stored anywhere, and the job asks for `id-token: write` only. It cannot make a version live: the trusted publisher on each package does not allow a direct `npm publish`.
7. The owner approves the staged versions (below). Only then are they on npm.

### Approving a release

Each package version waits in npm's staging area until it is approved with two-factor authentication. Before approving, compare what is staged with the signed release:

```sh
npm stage list                    # the staged versions and their ids
npm stage download <stage-id>     # the exact tarball, to check against SHA256SUMS
npm stage approve <stage-id>      # publishes it (asks for the two-factor code)
npm stage reject <stage-id>       # removes it
```

`pnpm release:approve v<version>` does the comparison for every package: it downloads each staged tarball and checks its hash against the release's `SHA256SUMS`, and approves nothing. With `--approve` it then asks once to confirm and once for a code from the authenticator app, and runs `npm stage approve --otp <code>` for each package, so one code serves all of them while it is valid (about half a minute; if one expires it asks for a fresh one and retries that package). With an empty code, npm asks for each package on its own: it prints an address for the two-factor check, which you open in a browser yourself (the script sets `BROWSER` to a command that does nothing unless you have set one, so pressing Enter cannot make npm fail). It stops at the first failure, and running it again continues with the ones still staged (a package already on npm is skipped). It needs `npm login` as the owner.

Approve every package, then check the tags (`npm view @rathkit/rte-core dist-tags`: `next` is the new version and `latest` has not moved) and install the packages in an empty project.

### How the version is chosen

From the commits since the last tag that touched files in any package, the highest of:

- **major**: a breaking change (`type!:` or a `BREAKING CHANGE:` footer). Nothing else is ever major, and in 0.x it is still a major (0.4.2 to 1.0.0), not shifted down.
- **minor**: a `feat` commit.
- **patch**: every other kind of commit (`fix`, `perf`, `refactor`, `docs`, `test`, `build`, `ci`, `chore`, `style`, `revert`).

The commit's scope (`feat(tables):`) does not matter: a commit counts for the release whatever its scope. A commit that touches no package file (a change only to CI, the repository's documents or the tools) changes nothing that is published, so it does not bump the version by itself; it is still listed in the changelog. A commit message that is not a Conventional Commit counts for nothing.

**While the current version is a prerelease** (`0.1.0-alpha.1`), Nx always makes the next one the next prerelease (`0.1.0-alpha.2`) whatever the commits say: leaving a prerelease is a decision, not a calculation. To start a new prerelease line from a stable version, add `--preid` (`nx release --preid alpha --skip-publish` turns a feature after `0.1.0` into `0.2.0-alpha.0`); to leave one, give the version: `nx release 0.1.0 --skip-publish`. The rules above then apply from the new stable version. (`tools/check-release.mjs` and the release workflow refuse a stable tag while the project is in alpha; lifting that is a deliberate change to that file, made when the first stable release is decided.)

Signed commits and tags: Nx runs `git commit` and `git tag --annotate`, and a tag made that way was not signed even with `tag.gpgSign` set, so `nx.json` asks for it outright (`tagArgs: ["--sign"]`). The release commit also gets the DCO sign-off (`commitArgs`). `pnpm check:release` fails on a tag without a signature; also run `git tag -v v<version>` before pushing, because a released tag is immutable and cannot be replaced.

**The very first release (`0.1.0-alpha.0`, done)** had no earlier tag and a written changelog entry, so Nx was not used for it: the versions were already `0.1.0-alpha.0`, `CHANGELOG.md` already had the entry; the tag was made with `git tag -s v0.1.0-alpha.0`. Nx Release takes over from that tag.

The changelog lists every commit since the last tag, grouped by type: features, fixes, speed, internal changes, documentation, tests, build, continuous integration, chores, style and reverts. No type is hidden. A breaking change (`!` or a `BREAKING CHANGE:` footer) also gets its own heading.

A dry run needs no tag: run the `release` workflow by hand with a tag name as input. It builds and checks everything and uploads the files as a workflow artifact, and creates and publishes nothing.

## Actions policy

The repository allows only GitHub's own actions, verified creators, and one more: `pnpm/setup` at one named commit, which sets up pnpm (the version in `packageManager`), the Node in `.node-version`, the pnpm cache and the install from the lockfile in one step. Workflows use those and nothing else, and install `cosign` from its GitHub release at a pinned version and checksum. `tools/check-workflows.test.mjs` fails on any other action, or on `pnpm/setup` at another commit. To move to a newer `pnpm/setup`, change the commit in the workflows and in the allowed-actions setting together. Only the oldest-Node import check (Node 22.14.0, set up with `actions/setup-node`) and the npm publishing job (Node only) set Node up separately.

## How the first release was made

A trusted publisher is configured on a package that already exists on npm, and npm has no way to set one up before a package's first publish, so the first release was partly manual. This is what was done, once:

1. The repositories were made public (recreated on 2026-10-30) and the `@rathkit` organization on npm was set up with required two-factor authentication.
2. The `release` workflow ran for the tag `v0.1.0-alpha.0`; the files were taken from the GitHub pre-release and checked as `docs/VERIFY.md` describes.
3. The eleven tarballs were published by hand from the owner's machine, with two-factor authentication: `npm publish <file>.tgz --access public --tag next`. These first versions have no provenance, because provenance needs the workflow to publish; the release notes say so.
4. On npmjs.com each package got a trusted publisher (Settings, Trusted Publisher): organization `rathkit`, repository `rte`, workflow `release.yml`, environment `npm`, with "Allow npm publish" and "Allow npm dist-tag" both left unchecked so that CI can only stage. The `npm` environment in the repository settings has the owner as a required reviewer, so a run waits for approval before it can stage.
5. The repository variable `NPM_PUBLISH` was set to `true`.

From then on the workflow stages the packages with provenance and the owner approves them (above). `0.1.0-alpha.3` was the first version published that way. The requirements of trusted publishing, from npm's documentation: npm CLI 11.5.1 or later and Node 22.14.0 or later in the publish job (the workflow uses Node 26, which brings npm 12), `id-token: write`, and a publisher entry per package. npm assigns `latest` to a package's first published version whatever tag is given, and `latest` cannot be removed, only moved: the packages therefore have `latest` on npm's `0.0.0-stage` placeholder, and an alpha is installed with `@next`.

A package added later has the same one-time steps: its first version is published by hand, then its trusted publisher is set. `@rathkit/rte-server` was the first such package. Until a package's first version is on npm, the `publish` job skips a package that is not on npm at all (a warning, not a failure) and stages the rest, and `pnpm release:approve` reports it as skipped. `@rathkit/rte-server` was skipped this way in `0.4.0-beta.1`, and that version was published by hand afterwards, with `--provenance=false` because there is no CI identity on a local machine.

## When a release goes wrong

A released tag is immutable: a tag, and the version it names, can never be reused. A release that fails after the tag is pushed therefore cannot be fixed in place; the fix is a new version number, and the failed one stays in the history. That is what happened to two versions, and the changelog says so under each:

- **`0.1.0-alpha.1`**: its tag was created without a signature, so the publish job was cancelled before anything was staged. A GitHub pre-release only.
- **`0.1.0-alpha.2`**: the publish step failed on a file path before anything was staged. A GitHub pre-release only.
- **`0.4.0-beta.0`**: the publish step staged seven packages and then stopped at `@rathkit/rte-server`, which was not on npm yet (npm cannot stage the first version of a package), so the last four were never staged. A GitHub pre-release only; its seven staged versions were never approved. The workflow was changed to skip a package that is not on npm and to stage the rest, and the release was made again as `0.4.0-beta.1`.

`npm view @rathkit/rte-core versions` therefore lists only `0.0.0-stage` (npm's placeholder), `0.1.0-alpha.0` (by hand, no provenance) and `0.1.0-alpha.3` (the first the workflow published). Use `0.1.0-alpha.3` or later.

If one leg of a run fails for a reason that has nothing to do with the code (a flaky test on one platform, a runner that did not start), run only that leg again on the same tag, with no new version: `gh run rerun <run-id> --failed`. If the failure needs a change to the repository, make the change and release a new version.

## Before a repository is made public

All of this was done before the flip (2026-10-30) and is the list to repeat for any repository that is added later:

1. The word check over the whole history, not only the files: `RATHKIT_DENYLIST=... node tools/check-denylist.mjs --history` (and read the files once more for references to other products outside `packages/rte-compat-*`; see "Naming other products" in `CONTRIBUTING.md`). The `history-scan` workflow runs it. A match that is harmless and already published is listed in `tools/denylist-history-skip.txt`.
2. `node tools/scan-secrets.mjs --history`: it looks through every commit for private keys and the common token formats. Confirm by hand that nothing it reports is real, and rotate anything that is.
3. Confirm `fixtures/` holds only scrubbed captures (`pnpm check:fixtures`).
4. Then flip the repository to public, turn on private vulnerability reporting, secret scanning and push protection, and a ruleset on `main`. Check that two-factor sign-in is required on GitHub and on npm, that no long-lived npm token is stored, and that the repository has issue and pull request templates and a `CODEOWNERS` file. The ruleset names the required checks by job name (`browsers`, `check`, `dco`, `title`): if a job in `ci.yml` is renamed or split, change the ruleset in the same change, or the old name never reports and every pull request is blocked.

## Decisions that are not made here

Decided: how `rathkit-pack` is distributed (an npm launcher with platform packages, crates.io, and GitHub releases), the timing of the company (Rathkit LLC exists), and the contribution terms (a DCO sign-off on every commit). Still open, and the owner's: the copyright holder named in `NOTICE`, which stays "Steven Rathbauer" until the assignment of the project's intellectual property to Rathkit LLC is signed, and the announcement.
