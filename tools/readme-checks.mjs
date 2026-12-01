// What the README files say about the packages, checked so that it cannot go stale: used by check-packages.mjs and tested on its own.
const REPOSITORY_LINK = /github\.com\/rathkit\/rte\/(?:blob|tree)\/([^/\s)"'<>`#?]+)((?:\/[^\s)"'<>`#?]*)?)/g;

/** Links into this repository that do not name the tag of `version`, or name a file `exists` says is not there. */
export function linkProblems(readme, version, exists) {
  const problems = [];
  for (const [link, ref, rest] of readme.matchAll(REPOSITORY_LINK)) {
    const path = rest.replace(/^\//, "");
    if (ref !== `v${version}`) problems.push(`${link} must point at v${version}, not ${ref}`);
    else if (path && !exists(path)) problems.push(`${link} points at a file that is not there`);
  }
  return problems;
}

const STATUS_LINES = [
  ["the status line", /\*\*Status: beta\.\*\* `([^`]+)`/],
  ["the line saying what is on npm", /on npm at `([^`]+)` under `next`/],
];

/** The main README names the published version twice; each place must name `version`. */
export function rootVersionProblems(readme, version) {
  return STATUS_LINES.flatMap(([what, pattern]) => {
    const found = pattern.exec(readme)?.[1];
    if (found === version) return [];
    return [found ? `${what} says ${found}, the packages are ${version}` : `${what} is missing`];
  });
}
