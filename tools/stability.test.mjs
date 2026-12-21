import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { judge, parseAccepted } from "./check-api.mjs";
import { parseList, renderDoc, stableBreaks } from "./plugin-api.mjs";
import { END, GROUPS, START } from "./stability.mjs";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const list = parseList(read("./stability.txt"));
const named = (group) => [...list].filter(([key]) => key.startsWith(`${group}.`));

test("every group has names, and every name has a status", () => {
  for (const [group] of GROUPS) assert.ok(named(group).length > 0, group);
  for (const [key, m] of list) assert.ok(m.status === "stable" || m.status === "experimental", key);
});

test("the five events a page hears are stable, with the element's spelling of each", () => {
  for (const name of ["ready", "change", "focus", "blur", "selection"]) {
    assert.equal(list.get(`Event.${name}`)?.status, "stable", name);
    assert.equal(list.get(`ElementEvent.rte-${name}`)?.status, "stable", name);
  }
});

test("the commands in COMMANDS.md that are core ones are on the list", () => {
  const commands = read("../docs/COMMANDS.md");
  for (const name of ["history.undo", "format.bold", "block.heading", "document.setHtml", "link.set", "list.bulleted", "table.insert", "find.open"]) {
    assert.ok(list.has(`Command.${name}`), name);
    assert.ok(commands.includes(name), `${name} is in COMMANDS.md`);
  }
});

test("STABILITY.md carries the table the list renders to", () => {
  assert.ok(read("../docs/STABILITY.md").includes(renderDoc(list, GROUPS, START, END)));
});

test("an option that was stable and is gone, or a command made experimental, fails the API check until it is accepted", () => {
  const before = parseList(["Option.maxLength stable :: readonly maxLength?: number", "Command.format.bold stable :: -", "Token.--rte-bg stable :: -"].join("\n"));
  const after = parseList(["Command.format.bold experimental :: -", "Token.--rte-bg stable :: -"].join("\n"));
  const extra = stableBreaks(before, after).map((b) => ({ ...b, specifier: "stability" }));
  const none = new Map();
  assert.deepEqual(judge("v1.0.0", none, none, [], extra).unlisted.map((b) => b.name), ["Option.maxLength", "Command.format.bold"]);
  const accepted = parseAccepted(["v1.0.0 stability Option.maxLength counts characters now", "v1.0.0 stability Command.format.bold renamed"].join("\n"));
  assert.deepEqual(judge("v1.0.0", none, none, accepted, extra).unlisted, []);
});
