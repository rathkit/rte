// The fuzzer's part of the tool tests: every saved finding (tools/fuzz/crashes) and every corpus input passes its oracle, a short
// fixed-seed run finds nothing, and the oracles see what they should. A finding the fuzzer saves fails here until it is fixed.
import assert from "node:assert/strict";
import { test } from "node:test";
import { corpus, crashes } from "./fuzz.mjs";
import { mutate, rng, targets, unsafeHtml, unsafeSvg } from "./targets.mjs";

test("every saved finding now passes its oracle", () => {
  for (const [file, target, input] of crashes()) {
    assert.ok(targets[target], `${file}: no target ${target}`);
    assert.equal(targets[target].run(input), undefined, file);
  }
});

test("every corpus input passes its oracle", () => {
  for (const target of Object.keys(targets)) {
    const inputs = corpus(target);
    assert.ok(inputs.length > 0, `no corpus for ${target}`);
    for (const [i, input] of inputs.entries()) assert.equal(targets[target].run(input), undefined, `${target} corpus ${i}`);
  }
});

test("a short run with fixed seeds finds nothing", () => {
  for (const [k, target] of Object.keys(targets).entries()) {
    const r = rng(7 + k);
    const seeds = corpus(target);
    for (let i = 0; i < 300; i++) {
      const input = i % 2 && seeds.length ? mutate(r, seeds[i % seeds.length], target) : targets[target].generate(r);
      assert.equal(targets[target].run(input), undefined, `${target} seed ${7 + k} input ${i}: ${JSON.stringify(input.slice(0, 200))}`);
    }
  }
});

test("the oracles see unsafe output", () => {
  assert.match(unsafeHtml('<p><a href="javascript:alert(1)">x</a></p>') ?? "", /scheme javascript/);
  assert.match(unsafeHtml('<p><a href=" java\tscript:x">x</a></p>') ?? "", /scheme/);
  assert.match(unsafeHtml('<p onclick="x">a</p>') ?? "", /event handler/);
  assert.match(unsafeHtml("<script>x</script>") ?? "", /element/);
  assert.match(unsafeHtml('<img src="data:text/html,x">') ?? "", /image/);
  assert.match(unsafeHtml('<span style="background: url(x)">a</span>') ?? "", /style/);
  assert.equal(unsafeHtml('<p><a href="https://x.test/">a</a><img src="data:image/png;base64,AA"><input type="checkbox" disabled></p>'), undefined);
  assert.match(unsafeSvg('<svg><rect fill="url(https://x.test/a"/></svg>') ?? "", /url/);
  assert.match(unsafeSvg('<svg><use href="https://x.test/a"/></svg>') ?? "", /link/);
  assert.equal(unsafeSvg('<svg><rect fill="url(#g)"/><use href="#g"/></svg>'), undefined);
  assert.match(targets.url.run("\u2006javascript:x") ?? "<fixed>", /<fixed>/);
});
