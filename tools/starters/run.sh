#!/usr/bin/env bash
# Checks one starter (starters/<name>): installs it from its lockfile, puts this repository's built packages over the installed @rathkit ones,
# builds it, serves the build, and drives it in a browser with the network switched off for everything after the install.
#   RTE_PLAYWRIGHT=<node_modules folder that has playwright> tools/starters/run.sh <name>      (pnpm build first)
set -eu
name=${1:?usage: run.sh <starter name>}
: "${RTE_PLAYWRIGHT:?set RTE_PLAYWRIGHT}"
here=$(cd "$(dirname "$0")/../.." && pwd)
[ -d "$here/starters/$name" ] || { echo "run.sh: no starter named $name" >&2; exit 2; }
[ -f "$here/packages/rte-core/dist/index.js" ] || { echo "run.sh: run pnpm build first" >&2; exit 2; }
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
# A copy, so nothing is installed into the repository and the starter works from any folder.
(cd "$here/starters/$name" && tar --exclude=node_modules --exclude=dist --exclude=.output --exclude=.next --exclude=.nuxt --exclude=.svelte-kit --exclude=.astro -cf - .) | tar -xf - -C "$work"
# The only step that uses the network. Copied files, not links into the store, so the overlay below cannot reach the store; no install script runs.
(cd "$work" && pnpm install --frozen-lockfile --ignore-scripts --config.package-import-method=copy)
node "$here/tools/starters/overlay.mjs" "$work"
export STARTER_NAME="$name"
exec unshare -rn bash -c '
  set -eu
  ip link set lo up
  RTE_PLAYWRIGHT="$2" CI=true NEXT_TELEMETRY_DISABLED=1 NUXT_TELEMETRY_DISABLED=1 ASTRO_TELEMETRY_DISABLED=1 DO_NOT_TRACK=1 node "$1/tools/starters/smoke.mjs" "$3"
' bash "$here" "$RTE_PLAYWRIGHT" "$work"
