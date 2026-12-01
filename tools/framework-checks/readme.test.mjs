import assert from "node:assert/strict";
import { test } from "node:test";
import { browserExamplePackages, exampleOf } from "./readme.mjs";

test("a page is built for every package's example except the server's, which is a Node program", () => {
  const built = browserExamplePackages();
  assert.ok(built.includes("rte-core") && built.includes("rte-ui"));
  assert.ok(!built.includes("rte-server"));
});

// The framework checks run by hand, so this is what tells CI that a README gained an example no page can run.
test("no example that gets a page imports from Node", () => {
  for (const pkg of browserExamplePackages()) assert.doesNotMatch(exampleOf(pkg).code, /from "node:/, pkg);
});
