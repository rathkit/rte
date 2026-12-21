import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { test } from "node:test";
import { browserExamplePackages, exampleOf, skippedExamplePackages } from "./readme.mjs";

test("a page is built for every package's example except the server's, which is a Node program", () => {
  const built = browserExamplePackages();
  assert.ok(built.includes("rte-core") && built.includes("rte-ui"));
  assert.ok(!built.includes("rte-server"));
});

test("a package is left out of the pages only for a stated reason, and the compat packages are the ones left out besides the server", () => {
  const skipped = skippedExamplePackages();
  assert.ok(skipped.length >= 17);
  for (const [pkg, why] of skipped) {
    assert.ok(why.length > 0, pkg);
    assert.ok(pkg === "rte-server" || pkg.startsWith("rte-compat-"), pkg);
  }
  // Nothing falls between the two lists.
  assert.equal(built().length + skipped.length, readdirSync(new URL("../../packages", import.meta.url)).length);
});

const built = () => browserExamplePackages();

// The framework checks run by hand, so this is what tells CI that a README gained an example no page can run.
test("no example that gets a page imports from Node", () => {
  for (const pkg of browserExamplePackages()) assert.doesNotMatch(exampleOf(pkg).code, /from "node:/, pkg);
});
