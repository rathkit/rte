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

Use pnpm, not npm. See the README for the Node and pnpm versions.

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

The editor's own source and documentation do not name other products. Compatibility packages are the exception: a package under `packages/compat-*` helps someone move from or work with a particular product, so it names that product.

- **Inside `packages/compat-<product>/`**, the code, tests and README may name the product.
- **Everywhere else**, only the package name may appear: `compat-<product>`, as in the lockfile, the changelog and a package list. The bare product name may not.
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
