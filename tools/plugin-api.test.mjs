import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { judge, parseAccepted } from "./check-api.mjs";
import { bodyMembers, declarationEnd, parseList, render, renderDoc, stableBreaks } from "./plugin-api.mjs";

const list = (lines) => parseList(lines.join("\n"));

test("the members of an interface are read with their shapes, whatever the layout", () => {
  const text = `interface Host {
    readonly editor: Handle;
    command<A, V>(def: Def<A, V>): void;
    highlight(name: string, spans: readonly {
        readonly from: Pos;
        readonly to: Pos;
    }[], priority?: number): void;
    onChange(listener: (change: Change) => void): Unsub;
}`;
  assert.deepEqual(bodyMembers(text).map(([name]) => name), ["editor", "command", "highlight", "onChange"]);
  assert.equal(bodyMembers(text)[3][1], "onChange(listener: (change: Change) => void): Unsub");
});

test("a declaration ends at its closing brace or its semicolon, and an arrow is not an angle bracket", () => {
  const a = "type F = (x: number) => void; type G = 1;";
  assert.equal(a.slice(0, declarationEnd(a, 0, false)), "type F = (x: number) => void;");
  const b = "interface I { a(): void; } interface J {}";
  assert.equal(b.slice(0, declarationEnd(b, 0, true)), "interface I { a(): void; }");
});

test("the list keeps a member's status when it is written again, and a new member starts experimental", () => {
  const previous = list(["Host.a stable :: a(): void", "Host.b experimental :: b(): void"]);
  const text = render([{ key: "Host.a", shape: "a(x: number): void" }, { key: "Host.c", shape: "c(): void" }], previous);
  const again = parseList(text);
  assert.equal(again.get("Host.a").status, "stable");
  assert.equal(again.get("Host.c").status, "experimental");
  assert.equal(again.has("Host.b"), false);
});

test("a stable member that is gone, changed or made experimental is a break; an experimental one may change freely", () => {
  const before = list(["Host.a stable :: a(): void", "Host.b stable :: b(): void", "Host.c stable :: c(): void", "Host.d experimental :: d(): void", "Host.e stable :: e(): void"]);
  const after = list(["Host.a stable :: a(x: number): void", "Host.c experimental :: c(): void", "Host.d experimental :: d(y: string): void", "Host.e stable :: e(): void", "Host.f stable :: f(): void"]);
  const found = stableBreaks(before, after);
  assert.deepEqual(found.map((b) => b.name), ["Host.a", "Host.b", "Host.c"]);
  assert.ok(found.every((b) => b.specifier === "plugin-api"));
  assert.deepEqual(stableBreaks(before, before), []);
});

test("a changed stable member passes the API check only when the break is accepted for that release", () => {
  const before = list(["Host.a stable :: a(): void"]);
  const after = list(["Host.a stable :: a(x: number): void"]);
  const extra = stableBreaks(before, after);
  const none = new Map();
  assert.deepEqual(judge("v1.0.0", none, none, [], extra).unlisted.map((b) => b.name), ["Host.a"]);
  const accepted = parseAccepted("v1.0.0 plugin-api Host.a takes a count now");
  const ok = judge("v1.0.0", none, none, accepted, extra);
  assert.deepEqual(ok.unlisted, []);
  assert.deepEqual(ok.accepted.map((b) => b.name), ["Host.a"]);
  assert.deepEqual(judge("v1.0.0", none, none, accepted, []).unused.map((a) => a.name), ["Host.a"]);
});

test("the list in the repository reads, and every member has a status", () => {
  const members = parseList(readFileSync(new URL("./plugin-api.txt", import.meta.url), "utf8"));
  assert.ok(members.size > 100);
  for (const [key, m] of members) assert.ok(m.status === "stable" || m.status === "experimental", key);
  assert.ok(members.get("PluginHost.command")?.status === "stable");
});

test("PLUGINS.md carries the table the list renders to", () => {
  const members = parseList(readFileSync(new URL("./plugin-api.txt", import.meta.url), "utf8"));
  assert.ok(readFileSync(new URL("../docs/PLUGINS.md", import.meta.url), "utf8").includes(renderDoc(members)));
});
