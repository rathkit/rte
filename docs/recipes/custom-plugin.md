# Recipe: a plugin of your own

A plugin is an object with an `id`, the plugin API versions it works with, and a `setup` function that gets the host. It adds commands,
keys, toolbar items and repairs through the host, and returns nothing the editor has to keep. The whole of the interface is in
[PLUGINS.md](PLUGINS.md) and the [API reference](api/plugin-api.md); this page builds one, a command that puts today's date at the caret.

## The plugin

```js run:custom-plugin
import { createEngine, exportHtml } from "@rathkit/rte-core";

/** @type {import("@rathkit/rte-core").Plugin} */
const today = {
  id: "acme.today",
  api: ">=1 <2", // the plugin API versions it was written for; a mismatch fails when it is added, not later
  setup(host) {
    host.command({
      name: "acme.today.insert",
      label: "Insert today's date",
      // `arg` is what the caller passes; `ctx.apply` is one undo step.
      run: (ctx, arg) => ctx.apply("acme.today", (doc, selection) => host.ops.insertText(doc, selection, (arg?.date ?? new Date()).toISOString().slice(0, 10))),
    });
    host.keybinding({ key: "Mod-Shift-d", command: "acme.today.insert" });
    host.ui("toolbar.main", { kind: "button", id: "acme.today", command: "acme.today.insert", label: "Date" });
  },
};

const engine = createEngine();
engine.use(today);
engine.commands.run("acme.today.insert", { date: new Date("2026-12-20T12:00:00Z") });
```

- **Names start with the plugin's id.** `acme.today.insert` cannot collide with a command of the editor or of another plugin. A name that
  is already taken is reported (`plugin-failed`, [ERRORS.md](ERRORS.md)) and that plugin is left out; the editor keeps working without it.
- **Changes go through `ctx.apply`.** It runs the edit on the current document and selection, makes one undo step, and tells everyone who
  subscribed. A command that does not change the document (it only reads) says `mutates: false`.
- **The toolbar item names the command; it holds no markup.** The styled interface draws it with the command's label and shows it
  disabled when the command says it cannot run.

## What the editor does with it

```js run:custom-plugin-use
import { createEngine, exportHtml } from "@rathkit/rte-core";

const engine = createEngine();
engine.use({
  id: "acme.today",
  api: ">=1 <2",
  setup(host) {
    host.command({
      name: "acme.today.insert",
      label: "Insert today's date",
      run: (ctx) => ctx.apply("acme.today", (doc, selection) => host.ops.insertText(doc, selection, "2026-12-20")),
    });
    host.keybinding({ key: "Mod-Shift-d", command: "acme.today.insert" });
  },
});

engine.commands.run("acme.today.insert");
engine.commands.run("history.undo");
```

An undo takes the whole insertion back, and the key is in the keymap, so a user interface can list it with the other shortcuts.

## Repairs and copy formats

A plugin can also keep the document right after every edit (`host.normalize`) and add formats to what copy writes (`host.copyFormat`). A
repair must be quick and must return the same document when there is nothing to put right, or it runs forever.

```js run:custom-plugin-repair
import { caret, createEngine, exportHtml, importHtml } from "@rathkit/rte-core";

// A document of at most three blocks: whatever an edit, a paste or a load leaves beyond that is cut off, as part of the same undo step.
const MAX = 3;
const short = {
  id: "acme.short",
  api: "1",
  setup(host) {
    host.normalize((doc, selection) => {
      if (doc.blocks.length <= MAX) return { doc, selection }; // nothing to put right: the same document back
      const kept = { ...doc, blocks: doc.blocks.slice(0, MAX) };
      return { doc: kept, selection: selection.focus.path[0] >= MAX ? caret({ path: [MAX - 1], offset: 0 }) : selection };
    });
    host.copyFormat((blocks) => ({ "text/x-acme": `${blocks.length} blocks` }));
  },
};

const engine = createEngine({ doc: importHtml("<p>one</p><p>two</p><p>three</p><p>four</p><p>five</p>") });
engine.use(short);
engine.setSelection({ anchor: { path: [0], offset: 3 }, focus: { path: [0], offset: 3 } });
engine.commands.run("text.insert", { text: "!" });
```

## Checking a plugin

Test it the way this page does: make an engine, add the plugin, run its commands, and look at `exportHtml(engine.document)`. No page is
needed, so the test runs in Node and takes milliseconds. A plugin that draws on the page has a `view`, which is the part that needs a
browser; keep what it decides in `setup` so most of it can be tested without one.
