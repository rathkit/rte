# Verifying a release

## Which versions

Use `0.1.0-alpha.3` or later: it is the first version the release workflow published, with provenance. `0.1.0-alpha.0` was published by hand and has no provenance. `0.1.0-alpha.1` and `0.1.0-alpha.2` are GitHub pre-releases only and are not on npm (`docs/RELEASING.md` says why). The examples below use `0.2.0-beta.0`; set `version` to the one you are checking.

```sh
version=0.2.0-beta.0
```

Every release lists what it is made of and can be checked three ways, with tools that are not ours. None of this needs the repository.

## The packages on npm: provenance

Packages published from the release workflow carry a signed statement of where and how they were built (npm provenance, made with Sigstore). To check the packages in a project:

```sh
npm audit signatures
```

It verifies the registry signatures and the provenance of everything in `node_modules`, and says which packages have none. (`0.1.0-alpha.0` was published by hand and has no provenance, and the release notes say so.)

## The release files: checksums and signature

Each GitHub release has a tarball for each package (28 from `0.7.0-beta.0`, which adds the compatibility packages; twelve from the first release with `rte-server`; eleven before it), a bill of materials (`*.cdx.json`) for each, `SHA256SUMS` and `SHA256SUMS.sigstore.json`: 58 files (26 before `0.7.0-beta.0`, 24 before that). Download them into one folder.

Check the files against the list:

```sh
sha256sum --check --strict SHA256SUMS
```

Check that the list was signed by this project's release workflow, using [cosign](https://github.com/sigstore/cosign) (keyless: the signature is tied to the workflow's identity, not to a key we keep):

```sh
cosign verify-blob \
  --bundle SHA256SUMS.sigstore.json \
  --certificate-identity-regexp '^https://github.com/rathkit/rte/\.github/workflows/release\.yml@refs/tags/v' \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com \
  SHA256SUMS
```

A passing check means the list came from the `release` workflow of `rathkit/rte` on a version tag.

To compare what npm serves with the release, pin the version (a tag such as `next` moves) and look for the tarball's line in the list:

```sh
npm pack @rathkit/rte-core@$version
sha256sum rathkit-rte-core-$version.tgz
grep rathkit-rte-core-$version.tgz SHA256SUMS      # the same hash
```

`sha256sum --check --ignore-missing SHA256SUMS` does the same for every tarball in the folder.

## What is inside: the bill of materials

Each `*.cdx.json` is a CycloneDX 1.5 document. Every package ships with no runtime dependencies, so each has itself as its only component and an empty `components` list:

```sh
jq '.components | length' rathkit-rte-core-$version.cdx.json   # 0
jq -r '.metadata.component.hashes[0].content' rathkit-rte-core-$version.cdx.json   # the sha-512 of the tarball
```

Optional peer dependencies (React, Vue and so on, for the wrapper packages) are the framework the wrapper is used with; they are not installed with the package and are not listed.

You can also see it in a project that installs the packages:

```sh
npm ls --omit=dev --all     # only @rathkit/* packages, nothing else
```

and, for nothing running at install time, each package's `package.json` has no `preinstall`, `install`, `postinstall` or `prepare` script (`npm install --ignore-scripts` changes nothing for these packages).

## Building it yourself

The tarballs can be rebuilt from the source of a release tag, byte for byte. `pnpm check:reproducible` (`tools/check-reproducible.mjs`) does it twice from the committed source, in two fresh folders with different names, time zones and locales, packs each package as it is published, and fails if any tarball differs; it names the files inside that differ. It runs in the nightly workflow. To compare with a release, check out its tag and run it, then compare the hashes it prints with `SHA256SUMS`:

```sh
git checkout v$version && pnpm install && RTE_PACK=<the rkp that tools/pack.ref pins> node tools/check-reproducible.mjs
```

`@rathkit/rte-ui` carries a script-tag file ([SCRIPT-TAG.md](SCRIPT-TAG.md)) that is made with `rathkit-pack` after the build, at the version and checksum `tools/pack.ref` pins. Set `RTE_PACK` to that binary, or the `rte-ui` tarball you rebuild lacks the file and does not match the release.

Build with the usual file mask (`umask 022`, as the release workflow has): npm keeps the permission bits of the built files in the tarball, so a build made with a stricter mask (`077`) differs in those bits, and only there. The same Node, pnpm and TypeScript versions as the release are needed (`.node-version` and the lockfile name them). Checked on 2026-11-28: the eleven tarballs rebuilt from `v0.3.0-beta.0` on a Linux desk (WSL2, Node 26.12, pnpm 12.14) have the hashes in that release's `SHA256SUMS`.
