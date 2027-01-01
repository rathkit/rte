# Contributing to Rathkit RTE

Thank you for wanting to help. This page is the whole process, in the order you will meet it.

**Status: beta.** This repository is public and `0.2.0-beta.0` is on npm, so outside pull requests are welcome for issues a maintainer has labeled `accepted`. Questions are welcome on Discord (see the end of this page).

## The short version

1. Read the [Code of Conduct](CODE_OF_CONDUCT.md) and the [AI policy](AI_POLICY.md).
2. Find an issue, or open one. Wait until a maintainer labels it `accepted`.
3. Fork the repository. Work in your fork, never in this one.
4. Sign every commit with a verified GPG key and add a DCO sign-off.
5. Open a pull request from your fork and fill in the template. CI must pass.
6. A maintainer reviews it. We merge when it is ready.

## Roles

Everyone starts with read access, and that is enough to fork, open issues and send pull requests.
You do not need to apply for anything to contribute code.

| Role | Access | How |
| --- | --- | --- |
| Everyone | Read | Nothing to do |
| Contributor | Triage: label and assign issues and pull requests | Apply with the "Apply for a role" issue form |
| Maintainer | Write: review and merge pull requests | By invitation |
| Owner | Admin | The project owner |

The people in each role are listed in [MEMBERS.md](MEMBERS.md). How roles are given and removed is
in [GOVERNANCE.md](GOVERNANCE.md).

## Fork only

Only the owner creates branches in this repository. Everyone else, maintainers included, works
from a fork and opens pull requests against `main`. The repository blocks other branches, so a
push to a branch here will fail.

## Issue first

Open an issue and describe the problem before you write code, then wait for the `accepted` label.
This saves you from writing a change we cannot take. A typo, a broken link or a one-line fix can
skip the issue.

## Sign your commits and sign off

Two separate things are required on every commit.

**A GPG signature** proves who made the commit. Set up a key and tell GitHub about it:

```sh
gpg --full-generate-key
git config --global user.signingkey <your key id>
git config --global commit.gpgsign true
```

Add the public key under Settings, SSH and GPG keys, and use an email address that is verified on
your GitHub account. GitHub shows a "Verified" badge on signed commits, and CI requires it.

**A DCO sign-off** is a line saying you have the right to submit the work, under the
[Developer Certificate of Origin](DCO). `git commit -s` adds it:

```text
Signed-off-by: Your Name <you@example.com>
```

The name and email must match the commit's author. To fix commits you already made:

```sh
git commit --amend --no-edit -s -S                 # the last commit
git rebase --exec 'git commit --amend --no-edit -s -S' origin/main   # all commits on your branch
git push --force-with-lease                        # to your fork
```

## Commit messages

- `type(scope): subject`, in the Conventional Commits style. Types: `feat`, `fix`, `docs`,
  `test`, `perf`, `refactor`, `chore`, `ci`, `build`, `style`.
- Imperative, lower case after the colon, no trailing period.
- The body explains why, not what. Write in American English.
- No other trailers. See the [AI policy](AI_POLICY.md).

## Before you open a pull request

```sh
pnpm install
pnpm check   # zero-deps check, typecheck, tests
pnpm build
pnpm check:size   # fails if a package grew beyond its recorded size
pnpm check:treeshake   # fails if importing a built file does something at load, or a bundle keeps code it should drop
```

If your change makes a package larger or a command slower and that is the price of the feature, say so and record it: `pnpm check:size --record "why"` for size, or an entry in `tools/bench/accepted.json` for speed (see "Regression gates" in `docs/MEASUREMENTS.md`). CI fails a change that does either without that record.

You need Node 26 and pnpm 12. Use pnpm, not npm. Installs refuse packages published less than three days ago, and dependency build scripts that `pnpm-workspace.yaml` does not allow. The only development tools are `nx`, `typescript` and `@types/node`, pinned to exact versions; tests use the built-in `node:test` runner on the TypeScript files directly.

The checks with real frameworks are a project of their own, `tools/framework-checks`, with its own lockfile. They need a browser driver and a bundler binary:

```sh
(cd tools/browser-checks && pnpm install --frozen-lockfile --ignore-scripts)
(cd tools/framework-checks && pnpm install --frozen-lockfile)
RTE_PLAYWRIGHT=tools/browser-checks/node_modules RTE_PACK=<rathkit-pack binary> tools/framework-checks/run.sh
```

## Writing a plugin

A plugin adds commands, keys and behavior to the editor, and is a separate entry point of `@rathkit/rte-core` (`@rathkit/rte-core/<name>`) so
that a page that does not use it does not pay for it. [docs/PLUGINS.md](docs/PLUGINS.md) lists what a plugin can do (`PluginHost`) and the rules a
plugin file follows. Read it first; this section is the path from an idea to a pull request.

### Propose it

Open an issue before you write code. Say what the plugin does, who needs it, what it adds to the size of a page that uses it, and why it is
not a recipe for the host (a plugin in your own page, written the way the sample below is, needs no pull request at all). We take plugins that
many pages need and that keep to the rules here; a niche feature is better as a package of its own.

### A sample plugin

A plugin is a value with an `id`, the plugin API versions it supports, and a `setup` function that is handed the host. This one adds a command that
upper-cases the selected text, and a key for it. It imports types only: everything else comes from the host.

```ts
// sample plugin
import type { Plugin } from "@rathkit/rte-core";

export const shout: Plugin = {
  id: "example.shout",
  api: ">=1 <2",
  setup(host) {
    host.command<void, never>({
      name: "example.shout",
      label: "Shout",
      run: (ctx) =>
        ctx.apply("shout", (doc, selection) => {
          const text = host.ops.selectedText(doc, selection);
          return text === "" ? { doc, selection } : host.ops.insertText(doc, selection, text.toUpperCase());
        }),
      state: (snapshot) => ({ enabled: host.ops.selectedText(snapshot.doc, snapshot.selection) !== "" }),
    });
    host.keybinding({ key: "Mod-Shift-u", command: "example.shout" });
  },
};
```

Test it with the engine, which has no browser, so a test runs in milliseconds on Node's own runner:

```ts
// sample plugin test
import assert from "node:assert/strict";
import { test } from "node:test";
import { createEngine, exportHtml, importHtml } from "@rathkit/rte-core";
import { shout } from "./shout.ts";

test("shout upper-cases the selection, and only when there is one", () => {
  const engine = createEngine({ doc: importHtml("<p>quiet words</p>"), platform: "other", onWarning: () => undefined });
  const remove = engine.use(shout);
  assert.equal(engine.commands.state("example.shout").enabled, false);
  engine.setSelection({ anchor: { path: [0], offset: 0 }, focus: { path: [0], offset: 5 } });
  assert.equal(engine.commands.run("example.shout"), true);
  assert.equal(exportHtml(engine.document), "<p>QUIET words</p>");
  remove();
  assert.equal(engine.commands.has("example.shout"), false);
});
```

These two blocks are run by `packages/rte-core/src/contributing-plugin.test.ts`, so the guide stays true.

### What a plugin pull request has

- **A folder** `packages/rte-core/src/<name>/` with `index.ts` (the entry point), `plugin.ts` (the engine part), and, if it draws on the page, `view.ts`. The plugin file
  imports types from the core only; `plugins-use-host.test.ts` fails when a bundled plugin takes anything the toolkit (`host.ops`) does not offer.
- **The entry in `packages/rte-core/package.json`**: the `exports` entry, the name in `rathkit.plugins`, and a budget (`"plugin": true`, 15 KB unless the
  issue agreed more). Add the entry to `tools/check-packages.mjs` and a probe to `tools/treeshake-probes.json` that forbids `dist/dom/`.
- **Tests** that fail before and pass after: the engine part on Node (as above), and a browser check in `tools/browser-checks` if it draws on the page or reads keys.
- **Size**: `pnpm build && pnpm check:size --record "new plugin"`. Zero runtime dependencies, as everywhere. `pnpm check:treeshake` must pass.
- **The public surface**: `node tools/check-exports.mjs --update` and commit the new list; every exported name has a doc comment. `pnpm check:api` shows the names added.
- **The plugin API**: `node tools/plugin-api.mjs --update` and commit `tools/plugin-api.txt` and the table in `docs/PLUGINS.md`; a change to a `stable` member needs an accepted break (see `docs/RELEASING.md`, "The plugin API").
- **The API reference**: it is written from the doc comments, so describe every export and member there, and run `node tools/api-reference.mjs --update` to rewrite `docs/api/`. An `@example` in a doc comment is run as a test (`pnpm check:examples`): use `node:assert` in it so it fails when it stops being true.
- **Options, events, commands and tokens**: `node tools/stability.mjs --update` and commit `tools/stability.txt` and `docs/STABILITY.md`; a change to a `stable` name needs an accepted break (see `docs/RELEASING.md`, "Stability of the options, events, commands and tokens").
- **Docs**: a page in `docs/` (the commands, the keys, the options, the limits) and a row in the command list in [docs/COMMANDS.md](docs/COMMANDS.md).
- **Accessibility**: every command has a name a person can read (`label`), a keyboard way to reach it, and works with the screen reader announcements in [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md).

### The review checklist

A reviewer asks, in this order:

1. Is it needed by many pages, and is the issue agreed?
2. Does it import only types from the core, and name the plugin API it supports?
3. Does everything it adds go away when the plugin is removed (`remove()`)?
4. Does it keep to the content policy: nothing that runs or loads is written, and what it reads goes through the importer?
5. Is it inside its size budget, and does a page without it pay nothing?
6. Does it work with the keyboard alone, with a screen reader, and in right-to-left text?
7. Do the tests fail without the change, and does the browser check run in all three engines?
8. Are the docs and the exports list updated, with no name that another entry point already uses?

## Pull requests

- One change per pull request, small enough to review in one sitting.
- Use the template. Say what changed and why, and how you checked it.
- Add tests for behavior changes and update the docs.
- Reply to review comments yourself (see the [AI policy](AI_POLICY.md)).

## Review and merging

Maintainers review every pull request, and the people in [CODEOWNERS](.github/CODEOWNERS) must
approve changes to their areas. Review is best-effort and there is no response-time promise. We may
close a pull request that does not follow this page.

## What we do not take

- **New runtime dependencies.** Rathkit packages ship with none, and CI enforces it.
- Code for the paid Rathkit Pro packages. Those do not accept outside contributions.
- Code copied from another project unless its license allows it and you say so in the pull
  request.
- Changes that skip signing or the sign-off.

## Naming other products

The editor's own source and documentation do not name other products. Compatibility packages are the exception: a package under `packages/rte-compat-*` helps someone move from or work with a particular product, so it names that product.

- **Inside `packages/rte-compat-<product>/`**, the code, tests and README may name the product.
- **Everywhere else**, only the package name may appear: `rte-compat-<product>`, as in the lockfile, the changelog and a package list. The bare product name may not.
- **Exported names are generic** (such as `mapOptions`), because `tools/exports.snapshot.txt` lists them outside the package.
- **Commit messages use only the package name.** The changelog is built from commit subjects, and the history scan reads whole messages.
- **A compatibility package does not depend on the product's own packages**, not even for development: they would be named in the lockfile.
- **No comparisons.** The rule below applies inside compatibility packages too.

`pnpm check:denylist` enforces the names. The word list and the names approved for compatibility packages are not stored in the repository; the owner sets them as the `RATHKIT_DENYLIST` and `RATHKIT_DENYLIST_COMPAT_ALLOW` secrets, and approves a name before its package is added.

## How we describe performance

This is the owner's rule, decided for 1.0 (roadmap item 3.6). It applies to this repository, the packages' READMEs, the site and every announcement.

- **Only measured numbers, each with its method.** A statement about speed, size or memory is a number from `docs/MEASUREMENTS.md` (or the size budgets in the packages), with a link to it. The method, the machine class, the date and the commits are there, and the benchmark behind them is [rathkit/rte-bench](https://github.com/rathkit/rte-bench), which anyone can run.
- **No claim without a number.** Words such as fastest, lightweight, blazing, tiny, snappy, speedy, lightning and instant are not used. Plain words such as fast, small and lean are used only beside the number that backs them; a pull request that adds one without it is changed in review.
- **Stand-ins are called stand-ins.** The runs with the CPU slowed down and the memory capped are Chromium with a limit set on it. They are never described as how the editor runs on a phone or any other device.
- **No comparison with another product, named or not.** This repository, rte-bench and the site do not compare RTE with other products, and do not name them for that purpose. Anyone may run the benchmark against whatever they like; we do not publish those results for them. A change to this rule is the owner's decision and comes first as an issue.
- **A figure that gets worse is said so.** A budget that is missed is listed in `docs/MEASUREMENTS.md` with the reason and an issue, and an approved increase is recorded where the gates read it (see "Before you open a pull request").

`tools/performance-wording.test.mjs` scans the READMEs and the documents for the words and phrases above that can be found by a scan, and it runs with the other tool tests.

## Security

Do not report security problems in issues. Follow the [security policy](https://github.com/rathkit/.github/blob/main/SECURITY.md).

## License

By contributing you certify the [DCO](DCO) and agree that your contribution is licensed under the
same license as the project, Apache-2.0 (see [LICENSE](LICENSE)). The copyright holder is named
in [NOTICE](NOTICE). You keep the copyright in your own
contribution.

## Questions

[Discord](https://discord.gg/A5VBxgPaex). It is best-effort and not a support commitment.

One person maintains this project. Issues and Discord posts are answered Monday to Friday; weekends are best effort.
