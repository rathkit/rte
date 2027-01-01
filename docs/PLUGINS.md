# Plugins and entry points

The core is the part that every editor needs. Everything else is a plugin that uses only what any plugin is given. Each member of the
plugin API is marked stable or experimental (see "What is stable and what is not" below): the stable ones keep their shape, and the rest can
still change until the same plugin has been shown to work with both a custom interface and the styled one (see `HEADLESS.md`).

## Entry points of `@rathkit/rte-core`

| Entry | What it is | Size, gzipped and minified |
| --- | --- | --- |
| `@rathkit/rte-core` | Model, import and export, edit operations, the engine, commands, keys, the plugin host, paste | 30.8 KB |
| `@rathkit/rte-core/dom` | The browser view (`Editor`) | 8.3 KB more |
| `@rathkit/rte-core/lists` | Bulleted, numbered and definition lists: commands, Tab, Enter and Backspace in items, typed shortcuts | 5.4 KB |
| `@rathkit/rte-core/tables` | Insert a table; add and remove rows and columns; merge and split cells; column widths; header row and column; caption, width and position; cell alignment; Tab and Shift+Tab between cells. See `TABLES.md` | 10.6 KB |
| `@rathkit/rte-core/find` | Find and replace: case and whole-word options, next and previous, replace one or all in a single undo step. See `COMMANDS.md` | 2.2 KB |
| `@rathkit/rte-core/autoformat` | Typed shortcuts: `# ` to `###### ` headings, `> ` quote, three backticks a code block, three dashes a rule, `**bold**`, `~~strike~~`, `*italic*`, `_italic_`, `` `code` ``, and a web address followed by a space becomes a link. One undo step takes a conversion back | 1.0 KB |
| `@rathkit/rte-core/markdown` | Markdown in plain-text paste, and Markdown out: `parseMarkdown`, `exportMarkdown`, `looksLikeMarkdown`, and a paste plugin. Off by default; see [MARKDOWN.md](MARKDOWN.md) | 9.1 KB |
| `@rathkit/rte-core/footnotes` | Footnotes: a numbered reference in the text, its note in a list at the end, kept together as people edit. In the standard editor; see [footnotes](guides/footnotes.md) | 2.1 KB |
| `@rathkit/rte-core/word` | Reads lists the way word processors write them | 1.0 KB |
| `@rathkit/rte-core/svg` | The SVG cleaner; lets content carry SVG images once cleaned | 2.5 KB |
| `@rathkit/rte-core/images` | The image policy: upload hook, inline limit, reports | 5.7 KB |
| `@rathkit/rte-core/code` | Code blocks: a language picker, Tab to indent, a copy command, and highlighting on the page only (a small built-in tokenizer or the host's own). Off by default; see [CODE-BLOCKS.md](CODE-BLOCKS.md) | 2.9 KB |
| `@rathkit/rte-core/details` | Collapsible sections (`details` and `summary`): make and remove them, open and close them, Enter, Backspace and Alt+Enter. Off by default; see [collapsible sections](guides/collapsible-sections.md) | 2.1 KB |
| `@rathkit/rte-core/presets` | Named block styles from a list the host gives: a class on paragraphs, headings, lists and tables, kept on load and paste only when listed, and a Styles menu. Opt-in, not in the standard editor; see [PRESETS.md](PRESETS.md) | 1.3 KB |
| `@rathkit/rte-core/fonts` | Font family and size from lists the host gives, kept on load and paste only when listed (a size maps to the nearest), with Font and Size menus. Opt-in, not in the standard editor; see [fonts](guides/fonts.md) | 1.0 KB |
| `@rathkit/rte-core/linking` | Anchors on paragraphs and headings, heading ids that stay put, the places a link can lead to, a table of contents, opening links, and an address pasted over text. See [LINKS.md](LINKS.md) | 2.3 KB |
| `@rathkit/rte-core/decorations` | Named highlights on text that follow edits, undo and reload, for comments and review notes. Experimental, opt-in; see [DECORATIONS.md](DECORATIONS.md) | 3.5 KB |
| `@rathkit/rte-core/modes` | Keeps the editor to inline text, a single line or plain text; the standard editor's `mode` option. See [editing modes](guides/editing-modes.md) | 0.9 KB |
| `@rathkit/rte-core/suggest` | A list of suggestions at the caret, for mentions and the like. Experimental, opt-in; see [suggestions](guides/suggestions.md) | 2.3 KB |
| `@rathkit/rte-core/embeds` | A page or a video from an approved provider, in a frame: closed by default (no providers, no embeds), a card until Load, the insert command and dialog, a pasted address, and presets in `embeds/providers`. See [EMBEDS.md](EMBEDS.md) | 1.9 KB |
| `@rathkit/rte-core/standard` | `createEditor()`: the editor with all of the above wired in except Markdown, which stays opt-in. Footnotes are on and can be left out with `footnotes: false` (so can `lists`, `tables`, `find`, `autoformat` and `linking`) | |

Budgets are 51 KB for the core and 66.5 KB for the core plus the browser view (gzipped, each file on its own, summed: an upper bound), 32 KB and 41.5 KB for the same two minified and bundled by `rathkit-pack`, and 15 KB for each plugin (18 KB for tables, which holds the table grid). The sizes above are the minified ones, measured with the `rathkit-pack` that `tools/pack.ref` pins; CI checks the stricter upper bound and the minified size of every entry. `pnpm check:graph` fails if a core file imports a
plugin, so "core without plugins" stays true.

## What stays in the core, and why

A document with lists must load, draw, save and survive deleting across items with no plugin, so the core keeps the list and
definition-list model, their addressing, their import and export, and how they are drawn. What the plugin adds is the editing
behavior: the commands, the keys, how Enter, Backspace and paste work inside items, and the typed shortcuts. Without the lists
plugin, Enter in an item is a line break and blocks pasted into an item become lines of text in it.

## What a plugin can do (`PluginHost`)

| Hook | Use |
| --- | --- |
| `command(def)` | Add a named command with its state. |
| `keybinding(binding)` | Bind a key chord to a command. Two plugins claiming one chord give a warning and the first keeps it. |
| `behavior(kind, behavior)` | Own Enter, Backspace-at-start and paste in a kind of container (`li`, `dt`, `dd`, `cell`). One plugin per kind. The `cell` behavior sees a paste before the selection is removed (`pasteOver`, a table pasted into a table) and plain text pasted into a cell (`pasteText`). The `li` behavior's Enter is also asked about an empty paragraph that is a child of an item. |
| `textTrigger(fn)` | See typed text before it is inserted and take it over (a list shortcut). |
| `importOptions({ sanitizeSvg, recognizers, blockClass, fontValue, embedFrame })` | Teach the importer: clean SVG images; recognize a source's markup; say which class names a block keeps (`blockClass(tag, name)`, the presets plugin), which font values a span keeps (`fontValue`, the fonts plugin) and which frames become embeds (`embedFrame`, the embeds plugin). Recognizers return data, not importer internals. |
| `exportOptions({ lazyImages, fluidImages })` | Ask for how HTML is written everywhere (`getHtml`, copy). The images plugin uses it; the answer is in `engine.exportOptions`. |
| `pasteTransform(fn)` | Change pasted blocks before they go in; may take time (an upload). |
| `fileHandler(fn)` | Turn pasted and dropped files into blocks. |
| `pasteHandler(fn)` | See the raw clipboard before anything is sanitized. |
| `copyFormat(fn)` | Add formats to what copy, cut and drag write (`{ "text/markdown": "..." }`), or replace the plain text. Gets the selected blocks. Later plugins win on the same type. |
| `normalize(fn)` | Put right what an edit left (a footnote whose reference was deleted). Runs after every edit that changes the document, on the result, inside the same undo step. Must return the same document when there is nothing to repair. |
| `ui(slot, item)` | Put an item in a place a user interface reads, such as the main toolbar. The item names a command and holds no markup. |
| `editor` | What a plugin sees of the editor (`EditorHandle`): the snapshot, `apply`, the command registry, `subscribe` and `select`, the key map, `warn` and `report`, the import options and the interface items. |
| `ops` | The editing operations as plain functions, so a plugin does not import the editor. |

A plugin names the plugin API versions it supports (`api: ">=1 <2"`), and a mismatch fails when it is added. Removing a plugin takes
everything it added away. A plugin file should contain only `import type` lines from the core (`mentions.sample.ts` is checked for that).
The lists, tables, find, word, SVG, images and presets plugins are built the same way, and a test (`plugins-use-host.test.ts`) fails if one of them takes anything from the core that is not also in `ops`, so an outside plugin can do everything these do through the host. The exception is a short list of helpers only the bundled plugins use (the table grid, base64, the cell border sides, the embed style): they are not in `ops`, so an editor that has no plugin carries none of them.

## What is stable and what is not

Every member of the plugin API is marked `stable` or `experimental`. The marks are in `tools/plugin-api.txt`, next to the shape each member has,
and `pnpm check:plugin-api` fails when a built type, the file or this table differs, so a change of shape is a reviewed change. A `stable`
member keeps its shape: `pnpm check:api` fails when one is removed, changed or made experimental, unless the break is accepted in
`tools/api-breaks.txt` and written in the changelog. An `experimental` member can change in any release. The rule that moves
`PLUGIN_API_VERSION` is in `RELEASING.md`, under "The plugin API".

Review for the beta: every hook in `PluginHost` has a user among the bundled plugins, so none was removed. The stable ones are the ones a plugin
outside the repository needs first and that more than one bundled plugin uses (commands, keys, paste, file and copy hooks, the repair run after
an edit, and the part of the editor a plugin reads). `behavior`, `textTrigger`, `ui`, `importOptions` and `exportOptions` serve one or two bundled
plugins each and stay experimental, as does the page-facing part (`view` and `ViewHost`). The `ops` toolkit stays experimental as a whole: some
of its functions have no bundled user because the toolkit is there for plugins outside the repository, and a promise about each of fifty-eight
functions would be a promise nobody has yet tested.

<!-- plugin-api:start -->

**Plugin**: What a plugin is: its name, the API it needs, how it is set up, and the part that draws on the page.

| Member | Status |
| --- | --- |
| `id` | stable |
| `api` | stable |
| `setup` | stable |
| `view` | experimental |

**PluginHost**: What a plugin is handed when it is set up, and can add to.

| Member | Status |
| --- | --- |
| `editor` | stable |
| `ops` | experimental |
| `command` | stable |
| `keybinding` | stable |
| `pasteHandler` | stable |
| `normalize` | stable |
| `copyFormat` | stable |
| `behavior` | experimental |
| `textTrigger` | experimental |
| `importOptions` | experimental |
| `exportOptions` | experimental |
| `pasteTransform` | stable |
| `fileHandler` | stable |
| `ui` | experimental |

**EditorHandle**: What a plugin sees of the editor: the same object a host gets, nothing more.

| Member | Status |
| --- | --- |
| `snapshot` | stable |
| `apply` | stable |
| `commands` | stable |
| `subscribe` | stable |
| `select` | stable |
| `keymap` | experimental |
| `warn` | stable |
| `report` | experimental |
| `importOptions` | experimental |
| `ui` | experimental |

**ViewHost**: What the browser view hands the part of a plugin that draws on the page.

| Member | Status |
| --- | --- |
| `element` | experimental |
| `engine` | experimental |
| `ops` | experimental |
| `listen` | experimental |
| `quiet` | experimental |
| `holdSelection` | experimental |
| `highlight` | experimental |
| `onChange` | experimental |
| `posFromDom` | experimental |
| `domFromPos` | experimental |

**Hook**: The shape of each function a plugin hands back, and of the objects it adds.

| Member | Status |
| --- | --- |
| `CommandDef` | stable |
| `KeyBinding` | stable |
| `PasteHandler` | stable |
| `PasteTransform` | stable |
| `FileHandler` | stable |
| `CopyFormatter` | stable |
| `Normalizer` | stable |
| `TextTrigger` | experimental |
| `ContainerBehavior` | experimental |
| `UiItem` | experimental |
| `UiSlot` | experimental |
| `ViewExtension` | experimental |

**Ops**: The editing toolkit, so a plugin does not import the editor.

| Member | Status |
| --- | --- |
| `isNotes` | experimental |
| `noteIds` | experimental |
| `asChildren` | experimental |
| `blockContainers` | experimental |
| `caret` | experimental |
| `clampPos` | experimental |
| `comparePath` | experimental |
| `containerPaths` | experimental |
| `selectedContainers` | experimental |
| `getContent` | experimental |
| `setContent` | experimental |
| `getBlock` | experimental |
| `kindAt` | experimental |
| `mapBlockList` | experimental |
| `fixup` | experimental |
| `pathKey` | experimental |
| `isCollapsed` | experimental |
| `inlineLength` | experimental |
| `inlineText` | experimental |
| `normalizeInline` | experimental |
| `sliceInline` | experimental |
| `ANCHOR_ID` | experimental |
| `NOTE_ID` | experimental |
| `COLUMN_WIDTH` | experimental |
| `COLOR_VALUE` | experimental |
| `ROW_HEIGHT` | experimental |
| `imageSelection` | experimental |
| `selectedImage` | experimental |
| `parseStyle` | experimental |
| `checkImageSrc` | experimental |
| `escapeText` | experimental |
| `escapeAttribute` | experimental |
| `insertText` | experimental |
| `insertBlocks` | experimental |
| `insertLineBreak` | experimental |
| `splitBlock` | experimental |
| `deleteSelection` | experimental |
| `deleteBackward` | experimental |
| `deleteForward` | experimental |
| `moveSelection` | experimental |
| `extractSelection` | experimental |
| `selectedText` | experimental |
| `toggleMark` | experimental |
| `setMark` | experimental |
| `removeMarks` | experimental |
| `rangeHasMark` | experimental |
| `setBlockType` | experimental |
| `setAlign` | experimental |
| `setLink` | experimental |
| `toggleQuote` | experimental |
| `toggleCodeBlock` | experimental |
| `insertRule` | experimental |
| `importHtml` | experimental |
| `importBlocks` | experimental |
| `importText` | experimental |
| `exportHtml` | experimental |
| `exportBlock` | experimental |
| `exportInline` | experimental |

<!-- plugin-api:end -->

## The part that draws on the page (`view`)

A plugin can also carry a `view` function: the part that only makes sense in a browser, such as the handles at a table's edges or the
corner that resizes an image. The engine never calls it; the browser view (`Editor`, and `createEditor` from `standard`) calls it when
the plugin is added, hands it a `ViewHost`, and calls what it returns when the plugin or the editor is removed.

| `ViewHost` | Use |
| --- | --- |
| `element`, `engine`, `ops` | The element the editor is drawn in, the engine, and the editing toolkit. |
| `listen(target, type, handler)` | Add an event listener that is taken away with the plugin. |
| `onChange(fn)` | Called after the editor has drawn each change, with `{ docChanged, selectionChanged, focusMoved }`. |
| `highlight(name, ranges, priority?)` | Draw ranges of the document (`{ from, to }`) as `::highlight(name)`, in place of the ones this editor drew under that name; `[]` removes them. Nothing is added to the page. Find and decorations use it. |
| `quiet()` | Say that the page was just changed by this plugin, so the editor does not take it for an edit from outside. |
| `holdSelection()` | Show the selection as a caret at its end, so a touch screen draws no handles or Copy menu over a picked image. |
| `posFromDom(node, offset)`, `domFromPos(pos)` | Map between a place in the page and a position in the document. |

The tables and images entries use it (`tables/view.ts`, `images/view.ts`), so a page that does not use them does not pay for them:
cell marks, row and column handles and resizing come with `tables()`, and image selection and the resize handle come with `images()`.
The engine-only plugin without these is `./plugin.ts` inside the package. An editor built from the parts without those plugins
still shows and edits tables and images; it just has no handles.

## Sharing a key

Two plugins may want the same chord, as lists and tables both want Tab. A binding marked `stack: true` shares its chord with others that say so: they are tried in the order they were added, and the first whose command does something takes the key. A command that does not apply returns false, so the key falls to the next one, and finally to the browser. Without `stack`, the first binding keeps the chord and a warning names the second.

## Plugin state

A plugin that has state of its own (a search in progress) keeps it with `ctx.setPluginState(id, value)` and reads it as `snapshot.plugins[id]`, so command states and interfaces are plain functions of the snapshot. It is not part of the document and not an undo step.

## The public surface

Every name each package exports is listed in `tools/exports.snapshot.txt`, one line per name, marked `value` or `type`, under its entry point.
`pnpm check:exports` (run in CI after the build) fails when the real exports differ from the list, so an added, removed or renamed export
is a reviewed change: run `node tools/check-exports.mjs --update` and commit the new list with the change. The check also fails for a new
export with no doc comment; the names that still lack one are in `tools/exports.undocumented.txt`, and the check asks for a line to be
removed once its declaration has a comment.

`pnpm check:api` compares the list with the one the last release shipped with, and fails when a name or an entry point is gone (or a value
became only a type) unless `tools/api-breaks.txt` lists the break: see "The compatibility check between releases" in `docs/RELEASING.md`.

A name is exported from one entry point only, so two imports in one file never clash and one name never means two things. The check fails
on a repeat. The one exception is among the framework wrappers (React, Vue, Svelte, Angular, jQuery), which share names such as
`RteEditor` and `useCommand` on purpose: a page uses one of them.

### Names

- Framework wrappers (React, Vue, Svelte, Angular, jQuery): the component or directive is `RteEditor`, its options are `RteOptions`, and
  hooks and composables are `useCommand`, `useSelector`, `useStore` (Svelte: `rteEditor`, `command`, `selector`).
- Custom elements: the class ends in `Element` (`RteEditorElement`, `RteToolbarElement`, `RteUiElement`), its options are
  `RteElementOptions`, and the tag names keep the short `rte-` prefix (`<rte-editor>`, `<rte-toolbar>`, `<rte-ui>`). Registering is `define()`
  for the editor and toolbar, `defineUi()` for the interface element.
- A wrapper component and an element class never share a name, so a page that imports both has nothing to alias.
