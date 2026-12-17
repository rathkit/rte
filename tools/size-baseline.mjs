// The size ratchet. The budget in each package.json is a ceiling with room under it; this holds each entry to the size recorded in
// size-baseline.json plus a margin, so growth that still fits under the ceiling is seen, and an increase is a recorded decision.
//   baselineProblems(baseline, measured) -> sentences, empty when every entry is within its recorded size plus the margin
//   recorded(baseline, measured, reason, date) -> the baseline with every size set to what was measured, and each change in its history
// Both take an optional last argument, "upper" (the default: each built file gzipped alone, summed) or "minified" (bundled and minified by
// the pinned rathkit-pack, recorded under  baseline.minified.sizes  with the version that made them in  baseline.minified.pack ).
// `measured` maps an entry ("@rathkit/rte-core core") to bytes. The margin is the larger of a share and a number of bytes, so a tiny
// entry is not held to a few bytes and a large one is not allowed a kilobyte.
const allowance = (baseline, bytes) => Math.max(Math.ceil((bytes * baseline.margin.percent) / 100), baseline.margin.bytes);

const sizesOf = (baseline, kind) => (kind === "minified" ? baseline.minified?.sizes ?? {} : baseline.sizes);
const label = (name, kind) => (kind === "minified" ? `${name} (minified)` : name);

export function baselineProblems(baseline, measured, kind = "upper") {
  const out = [];
  const sizes = sizesOf(baseline, kind);
  for (const [name, bytes] of Object.entries(measured)) {
    const was = sizes[name];
    const what = label(name, kind);
    if (was === undefined) { out.push(`${what} has no recorded size: run  pnpm check:size --record "new entry"`); continue; }
    const room = allowance(baseline, was);
    if (bytes > was + room) {
      out.push(`${what} grew from ${was} to ${bytes} bytes (+${bytes - was}), over the margin of ${room} bytes. If the growth is approved: pnpm check:size --record "why"`);
    }
  }
  for (const name of Object.keys(sizes)) if (!(name in measured)) out.push(`${label(name, kind)} is recorded but no longer measured: run  pnpm check:size --record "entry removed"`);
  return out;
}

/** `pack` is the version of the minifier that measured a "minified" map; it is stored with the sizes. */
export function recorded(baseline, measured, reason, date, kind = "upper", pack = undefined) {
  const was = sizesOf(baseline, kind);
  const sizes = { ...Object.fromEntries(Object.entries(was).filter(([name]) => name in measured)) };
  const history = [...baseline.history];
  for (const [name, bytes] of Object.entries(measured)) {
    const from = was[name];
    if (from !== bytes) history.push({ date, entry: label(name, kind), from: from ?? null, to: bytes, reason });
    sizes[name] = bytes;
  }
  for (const name of Object.keys(was)) if (!(name in measured)) history.push({ date, entry: label(name, kind), from: was[name], to: null, reason });
  const sorted = Object.fromEntries(Object.entries(sizes).sort(([a], [b]) => a.localeCompare(b)));
  if (kind === "minified") return { ...baseline, minified: { pack, sizes: sorted }, history };
  return { ...baseline, sizes: sorted, history };
}

/** tools/pack.ref: "tag v0.5.0-beta.2", "version 0.5.0-beta.2", and one "sha256 <platform> <hash>" line per tarball. */
export function parsePackRef(text) {
  const ref = { tag: undefined, version: undefined, sha256: {} };
  for (const line of text.split("\n")) {
    const [key, a, b] = line.trim().split(/\s+/);
    if (key === "tag") ref.tag = a;
    else if (key === "version") ref.version = a;
    else if (key === "sha256" && a && b) ref.sha256[a] = b;
  }
  return ref;
}

/** What `rkp --version` prints ("rkp 0.5.0-beta.2") against the version tools/pack.ref pins; a sentence when they differ. */
export function packVersionProblem(printed, ref) {
  const version = printed.trim().split(/\s+/).pop();
  return version === ref.version ? undefined : `the minifier is ${version} but tools/pack.ref pins ${ref.version}: use the pinned release (the CI step shows how it is downloaded and checked)`;
}
