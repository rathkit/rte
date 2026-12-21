---
title: "Plugin API"
description: "Every member of the plugin API: what a plugin is, what it is given, and what it hands back."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

A plugin is an object with an `id`, the `api` versions it supports and a `setup(host)` function. Each member is `stable` or `experimental`; the rule is in [Plugins](PLUGINS) and `RELEASING.md`.

## Plugin

| Member | Status | What it is | Declared as |
| --- | --- | --- | --- |
| `id` | stable | Unique and namespaced: `rathkit.table`, `acme.mentions`. | `readonly id: string` |
| `api` | stable | The plugin API versions it supports: `1`, `1.x`, or a range such as `>=1 <3`. | `readonly api: string` |
| `setup` | stable | Called once when the plugin is added, with the host. | `setup(host: PluginHost): void \| Unsubscribe` |
| `view` | experimental | Only in a browser: the part that draws and handles things on the page (table handles, say). | `readonly view?: ViewExtension` |

## PluginHost

What a plugin is handed when it is set up.

| Member | Status | What it is | Declared as |
| --- | --- | --- | --- |
| `editor` | stable | What the plugin sees of the editor: the snapshot, `apply`, the commands and the rest of `EditorHandle`. | `readonly editor: EditorHandle` |
| `ops` | experimental | The editing operations, so a plugin does not import the editor to use them. | `readonly ops: Ops` |
| `command` | stable | Adds a named command. | `command<A, V>(def: CommandDef<A, V>): void` |
| `keybinding` | stable | Binds a key chord to a command. | `keybinding(binding: KeyBinding): void` |
| `pasteHandler` | stable | Sees the raw clipboard before anything is cleaned; the first handler to return blocks takes the paste. | `pasteHandler(handler: PasteHandler): void` |
| `normalize` | stable | Adds a repair that runs after every edit that changes the document. | `normalize(normalizer: Normalizer): void` |
| `copyFormat` | stable | Adds formats to what copy, cut and drag write to the clipboard. | `copyFormat(formatter: CopyFormatter): void` |
| `behavior` | experimental | Takes over Enter, Backspace at the start, and paste inside a kind of container the plugin owns (list items, definition entries, table cells). | `behavior(kind: ContainerKind, behavior: ContainerBehavior): void` |
| `textTrigger` | experimental | Watches typed text before it is inserted, to turn a shortcut into something else. | `textTrigger(trigger: TextTrigger): void` |
| `importOptions` | experimental | Adds to how HTML is imported everywhere (loading, paste, drop): an SVG cleaner, recognizers for a source's markup, the class names blocks may keep, the font values a span may keep, the frames that become embeds. | `importOptions(options: Pick<ImportOptions, "sanitizeSvg" \| "recognizers" \| "blockClass" \| "fontValue" \| "embedFrame">): void` |
| `exportOptions` | experimental | Asks for how HTML is written everywhere (getHtml, copy): the images plugin uses it for `lazyImages` and `fluidImages`. | `exportOptions(options: ExportOptions): void` |
| `pasteTransform` | stable | Changes pasted blocks before they are inserted. | `pasteTransform(transform: PasteTransform): void` |
| `fileHandler` | stable | Handles pasted and dropped files. | `fileHandler(handler: FileHandler): void` |
| `ui` | experimental | Puts an item in a place a user interface can read, such as the main toolbar. | `ui(slot: UiSlot, item: UiItem): void` |

## EditorHandle

What a plugin sees of the editor.

| Member | Status | What it is | Declared as |
| --- | --- | --- | --- |
| `snapshot` | stable | The current state. | `get snapshot(): EditorSnapshot` |
| `apply` | stable | Runs one edit against the current document and selection as a single history step. | `apply(kind: string, op: (doc: Doc, sel: Selection) => EditResult, join?: boolean): boolean` |
| `commands` | stable | The commands, by name: run one, read its state, or watch it. | `readonly commands: CommandRegistry` |
| `subscribe` | stable | Calls back once per turn of the event loop in which anything changed. | `subscribe(listener: Listener): Unsubscribe` |
| `select` | stable | Calls back when a selected part of the state changes, not on every change. | `select<T>(selector: (snapshot: EditorSnapshot) => T, onChange: (value: T) => void, equals?: (a: T, b: T) => boolean): Unsubscribe` |
| `keymap` | experimental | The key bindings, by chord. | `readonly keymap: Keymap` |
| `warn` | stable | What a plugin says to the developer: reported with the code `plugin-message`. | `readonly warn: (message: string) => void` |
| `report` | experimental | Reports a problem on the one channel (`onWarning`; the console when there is none). | `readonly report: (warning: Warning) => void` |
| `importOptions` | experimental | How HTML is imported here: what plugins have added (an SVG cleaner, recognizers). | `readonly importOptions: { -readonly [K in keyof ImportOptions]: ImportOptions[K]; } & { recognizers: NonNullable<ImportOptions["recognizers"]>; }` |
| `ui` | experimental | Interface items that plugins and the editor offer, by place. | `readonly ui: UiRegistry` |

## ViewHost

What the browser view hands the part of a plugin that draws on the page.

| Member | Status | What it is | Declared as |
| --- | --- | --- | --- |
| `element` | experimental | The element the editor is drawn in (an `HTMLElement`). | `readonly element: object` |
| `engine` | experimental | The editor's engine. | `readonly engine: Engine` |
| `ops` | experimental | The editing operations, so the view code does not import the editor. | `readonly ops: Ops` |
| `listen` | experimental | Adds an event listener that is taken away again when the editor or the plugin is. | `listen(target: object, type: string, handler: (event: never) => void): void` |
| `quiet` | experimental | Called after the page was changed by the plugin itself, so the editor does not take it for a change from outside. | `quiet(): void` |
| `holdSelection` | experimental | Shows the selection the editor holds as a caret at its end on the page, so a touch screen draws no handles and no Copy menu of its own over it (a picked image, say). | `holdSelection(): void` |
| `highlight` | experimental | Draws these stretches of the document under the CSS highlight `name`, in place of the ones this editor drew there before; an empty list removes them. | `highlight(name: string, spans: readonly { readonly from: Pos; readonly to: Pos; }[], priority?: number): void` |
| `onChange` | experimental | Called after the editor has drawn each change. | `onChange(listener: (change: ViewChange) => void): Unsubscribe` |
| `posFromDom` | experimental | The position in the document for a place in the page (`Node`, offset), or null. | `posFromDom(node: object, offset: number): Pos \| null` |
| `domFromPos` | experimental | The place in the page (`Node`, offset) for a position in the document, or null. | `domFromPos(pos: Pos): { readonly node: object; readonly offset: number; } \| null` |

## Hooks

The functions and objects a plugin hands to the host.

| Type | Status | What it is | Declared as |
| --- | --- | --- | --- |
| `CommandDef` | stable | A command a plugin adds: its name and label, whether it changes the document, what it does when it runs, and how its state follows the snapshot. | `export interface CommandDef<A = unknown, V = unknown> { /** Stable and namespaced: `format.bold`, `block.heading`, `history.undo`. Plugin commands start with the plugin id. */ readonly name: string; /** A default label in English. Hosts translate it by name. */ readonly label: string; /** Whether the command changes the document. Such commands are disabled in a read-only editor. Default true. */ readonly mutates?: boolean; /** Runs the command. False means it does not apply here and nothing changed. */ run(ctx: CommandContext, arg: A): boolean; /** The state the command reports. Must be pure and cheap. `enabled` and `active` default to true and false. */ state?(snapshot: EditorSnapshot): { readonly enabled?: boolean; readonly active?: boolean; readonly value?: V; }; }` |
| `KeyBinding` | stable | A key chord and the command it runs, with an optional argument. | `export interface KeyBinding { /** A chord such as `Mod-b`, `Mod-Shift-z`, `Tab` or `Shift-Tab`. `Mod` is Command on Apple platforms and Control elsewhere. */ readonly key: string; readonly command: string; readonly arg?: unknown; /** * The chord may be shared. Bindings that all say so are tried in the order they were added, until one of their commands does something; * Tab is shared this way by lists and tables. */ readonly stack?: boolean; }` |
| `PasteHandler` | stable | Returns blocks to insert, or undefined to let the next handler (and finally the built-in one) try. | `export type PasteHandler = (data: ClipboardData) => readonly Block[] \| undefined;` |
| `PasteTransform` | stable | Looks at blocks about to be pasted and returns the blocks to insert. | `export type PasteTransform = (blocks: readonly Block[]) => readonly Block[] \| Promise<readonly Block[]>;` |
| `FileHandler` | stable | Turns pasted or dropped files into blocks, or returns undefined if it does not handle them. | `export type FileHandler = (files: readonly FileLike[]) => readonly Block[] \| undefined \| Promise<readonly Block[] \| undefined>;` |
| `CopyFormatter` | stable | Gives the formats a copy, cut or drag writes besides the editor's own HTML and plain text: `{ "text/markdown": "..." }`. | `export type CopyFormatter = (blocks: readonly Block[]) => Readonly<Record<string, string>> \| undefined;` |
| `Normalizer` | stable | Puts right what an edit left, such as a footnote whose reference was deleted. | `export type Normalizer = (doc: Doc, selection: Selection) => EditResult;` |
| `TextTrigger` | experimental | Runs when text is typed, before it is inserted. | `export type TextTrigger = (doc: Doc, sel: Selection, typed: string) => TriggerResult \| undefined;` |
| `ContainerBehavior` | experimental | What a plugin does inside a kind of container it owns: Enter, Backspace at the start, and paste. | `export interface ContainerBehavior { /** * Enter in a container of this kind, with the selection already removed. Undefined: use the default (a line break). For `li` it is * also asked about Enter in an empty paragraph that is a child of an item, with that paragraph's position; undefined there leaves * the default (another paragraph). */ split?(doc: Doc, pos: Pos): EditResult \| undefined; /** Backspace at the very start of a container of this kind. Undefined: use the default (join with the one before). */ backspaceAtStart?(doc: Doc, pos: Pos): EditResult \| undefined; /** Several blocks pasted into a container of this kind, with the text before and after the caret. Undefined: use the default. */ insertBlocks?(doc: Doc, pos: Pos, blocks: readonly Block[], before: Inline[], after: Inline[]): EditResult \| undefined; /** * Blocks pasted anywhere, before the selection is removed, so a plugin that owns a kind of container can see a selection that * spans several of them (a range of table cells). Asked of the `cell` behavior only. Undefined: the paste goes on as usual. */ pasteOver?(doc: Doc, sel: Selection, blocks: readonly Block[]): EditResult \| undefined; /** * Plain text pasted (with no HTML) while the selection is in a container of this kind, which the plugin may read as blocks instead * (text with tabs as table cells). Asked of the `cell` behavior only. Undefined: the text is pasted as it is. */ pasteText?(text: string): readonly Block[] \| undefined; }` |
| `UiItem` | experimental | An item a plugin or the editor puts in a slot for a user interface to draw: a button, a toggle, a menu and the like. | `export type UiItem = (Placement & { readonly kind: "button"; readonly command: string; readonly arg?: unknown; readonly icon?: IconName; readonly label?: string; readonly swatch?: string; }) /** Like a button, but it shows whether the command is active (`aria-pressed`). */ \| (Placement & { readonly kind: "toggle"; readonly command: string; readonly arg?: unknown; readonly icon?: IconName; readonly label?: string; readonly swatch?: string; }) \| (Placement & { readonly kind: "menu"; readonly label: string; readonly icon?: IconName; readonly items: readonly UiItem[]; }) /** Choose one of several values;` |
| `UiSlot` | experimental | The name of a place an interface reads items from, such as the main toolbar. | `export type UiSlot = string;` |
| `ViewExtension` | experimental | The page-facing part of a plugin: set up once the editor has a page, returns what takes it away again. | `export type ViewExtension = (host: ViewHost) => void \| Unsubscribe;` |

## Ops

The editing toolkit, `host.ops`. Every function is experimental.

| Function | Status | Declared as |
| --- | --- | --- |
| `isNotes` | experimental | `isNotes: (block: Block \| undefined) => block is List & {notes: true;};` |
| `noteIds` | experimental | `noteIds: (doc: Doc) => string[];` |
| `asChildren` | experimental | `asChildren(blocks: readonly Block[]): ItemChild[];` |
| `blockContainers` | experimental | `blockContainers(block: Block, prefix: readonly number[]): Path[];` |
| `caret` | experimental | `caret: (pos: Pos) => Selection;` |
| `clampPos` | experimental | `clampPos(doc: Doc, pos: Pos): Pos;` |
| `comparePath` | experimental | `comparePath(a: Path, b: Path): number;` |
| `containerPaths` | experimental | `containerPaths(doc: Doc): Path[];` |
| `selectedContainers` | experimental | `selectedContainers(doc: Doc, sel: Selection): Path[];` |
| `getContent` | experimental | `getContent(doc: Doc, path: Path): readonly Inline[];` |
| `setContent` | experimental | `setContent: (doc: Doc, path: Path, content: readonly Inline[]) => Doc;` |
| `getBlock` | experimental | `getBlock(doc: Doc, path: Path): Block \| undefined;` |
| `kindAt` | experimental | `kindAt(doc: Doc, path: Path): "p" \| "h" \| "pre" \| "li" \| "dt" \| "dd" \| undefined;` |
| `mapBlockList` | experimental | `mapBlockList(doc: Doc, path: Path, fn: (blocks: readonly Block[], index: number) => readonly Block[]): Doc;` |
| `fixup` | experimental | `fixup(doc: Doc): Doc;` |
| `pathKey` | experimental | `pathKey: (path: Path) => string;` |
| `isCollapsed` | experimental | `isCollapsed: (sel: Selection) => boolean;` |
| `inlineLength` | experimental | `inlineLength: (content: readonly Inline[]) => number;` |
| `inlineText` | experimental | `inlineText(content: readonly Inline[]): string;` |
| `normalizeInline` | experimental | `normalizeInline(content: readonly Inline[]): Inline[];` |
| `sliceInline` | experimental | `sliceInline(content: readonly Inline[], from: number, to?: number): Inline[];` |
| `ANCHOR_ID` | experimental | `readonly ANCHOR_ID: RegExp` |
| `NOTE_ID` | experimental | `readonly NOTE_ID: RegExp` |
| `COLUMN_WIDTH` | experimental | `readonly COLUMN_WIDTH: RegExp` |
| `COLOR_VALUE` | experimental | `readonly COLOR_VALUE: RegExp` |
| `ROW_HEIGHT` | experimental | `readonly ROW_HEIGHT: RegExp` |
| `imageSelection` | experimental | `imageSelection: (path: Path, offset: number) => Selection;` |
| `selectedImage` | experimental | `selectedImage(doc: Doc, sel: Selection): SelectedImage \| undefined;` |
| `parseStyle` | experimental | `parseStyle(style: string \| undefined): Map<string, string>;` |
| `checkImageSrc` | experimental | `checkImageSrc: (src: string, maxDataLength?: number, sanitizeSvg?: ImportOptions["sanitizeSvg"], relative?: boolean) => string \| undefined;` |
| `escapeText` | experimental | `escapeText: (value: string) => string;` |
| `escapeAttribute` | experimental | `escapeAttribute: (value: string) => string;` |
| `insertText` | experimental | `insertText(doc: Doc, sel: Selection, value: string, marks?: readonly Mark[]): EditResult;` |
| `insertBlocks` | experimental | `insertBlocks(doc: Doc, sel: Selection, blocks: readonly Block[], behaviors?: Behaviors): EditResult;` |
| `insertLineBreak` | experimental | `insertLineBreak(doc: Doc, sel: Selection): EditResult;` |
| `splitBlock` | experimental | `splitBlock(doc: Doc, sel: Selection, behaviors?: Behaviors): EditResult;` |
| `deleteSelection` | experimental | `deleteSelection(doc: Doc, sel: Selection): EditResult;` |
| `deleteBackward` | experimental | `deleteBackward(doc: Doc, sel: Selection, behaviors?: Behaviors): EditResult;` |
| `deleteForward` | experimental | `deleteForward(doc: Doc, sel: Selection): EditResult;` |
| `moveSelection` | experimental | `moveSelection(doc: Doc, source: Selection, target: Pos, copy: boolean, behaviors?: Behaviors): EditResult;` |
| `extractSelection` | experimental | `extractSelection(doc: Doc, sel: Selection): Block[];` |
| `selectedText` | experimental | `selectedText(doc: Doc, sel: Selection): string;` |
| `toggleMark` | experimental | `toggleMark(doc: Doc, sel: Selection, mark: Mark): EditResult;` |
| `setMark` | experimental | `setMark(doc: Doc, sel: Selection, mark: Mark): EditResult;` |
| `removeMarks` | experimental | `removeMarks(doc: Doc, sel: Selection, types: readonly MarkType[]): EditResult;` |
| `rangeHasMark` | experimental | `rangeHasMark(doc: Doc, sel: Selection, type: MarkType): boolean;` |
| `setBlockType` | experimental | `setBlockType(doc: Doc, sel: Selection, kind: BlockKind): EditResult;` |
| `setAlign` | experimental | `setAlign(doc: Doc, sel: Selection, align: Align): EditResult;` |
| `setLink` | experimental | `setLink(doc: Doc, sel: Selection, link: string \| LinkMark \| undefined, newTab?: boolean, text?: string): EditResult;` |
| `toggleQuote` | experimental | `toggleQuote(doc: Doc, sel: Selection): EditResult;` |
| `toggleCodeBlock` | experimental | `toggleCodeBlock(doc: Doc, sel: Selection): EditResult;` |
| `insertRule` | experimental | `insertRule(doc: Doc, sel: Selection): EditResult;` |
| `importHtml` | experimental | `importHtml(html: string, options?: ImportOptions): Doc;` |
| `importBlocks` | experimental | `importBlocks(html: string, options?: ImportOptions): Block[];` |
| `importText` | experimental | `importText(value: string): Block[];` |
| `exportHtml` | experimental | `exportHtml(doc: Doc, separator?: string, options?: ExportOptions): string;` |
| `exportBlock` | experimental | `exportBlock(block: Block): string;` |
| `exportInline` | experimental | `exportInline(content: readonly Inline[]): string;` |
