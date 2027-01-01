---
title: "@rathkit/rte-core"
description: "Document model, transforms, commands, view layer and plugin API for Rathkit RTE."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

`@rathkit/rte-core`

Document model, transforms, commands, view layer and plugin API for Rathkit RTE.

## Entry points

| Import | Names |
| --- | --- |
| `@rathkit/rte-core` | 183 |
| `@rathkit/rte-core/dom` | 8 |
| `@rathkit/rte-core/lists` | 19 |
| `@rathkit/rte-core/tables` | 38 |
| `@rathkit/rte-core/autoformat` | 5 |
| `@rathkit/rte-core/find` | 15 |
| `@rathkit/rte-core/footnotes` | 3 |
| `@rathkit/rte-core/markdown` | 7 |
| `@rathkit/rte-core/word` | 1 |
| `@rathkit/rte-core/svg` | 5 |
| `@rathkit/rte-core/images` | 13 |
| `@rathkit/rte-core/code` | 12 |
| `@rathkit/rte-core/embeds` | 4 |
| `@rathkit/rte-core/embeds/providers` | 5 |
| `@rathkit/rte-core/details` | 7 |
| `@rathkit/rte-core/presets` | 5 |
| `@rathkit/rte-core/fonts` | 6 |
| `@rathkit/rte-core/linking` | 8 |
| `@rathkit/rte-core/decorations` | 6 |
| `@rathkit/rte-core/html` | 5 |
| `@rathkit/rte-core/upgrade` | 3 |
| `@rathkit/rte-core/modes` | 4 |
| `@rathkit/rte-core/suggest` | 3 |
| `@rathkit/rte-core/standard` | 4 |

## Example

This is the example in the package README, built and run as written by the checks in `docs/SUPPORT.md`.

```js
import { createEditor } from "@rathkit/rte-core/standard";

const surface = document.createElement("div");
surface.setAttribute("aria-label", "Body");   // an unnamed editor is announced as just "text box"
document.body.append(surface);

const editor = createEditor({ element: surface, html: "<p>Hello</p>" });

editor.commands.run("format.bold");           // every action is a named command
editor.subscribe(() => console.log(editor.getHtml()));
```

## `@rathkit/rte-core`

### `ANCHOR_ID`

Constant. Import it from `@rathkit/rte-core`.

What the id of a paragraph or heading (its anchor) may be: a letter, then letters, digits, `-` and `_`. Ids that start like the
footnotes' own (`fn-`, `fnref-`) are not allowed. Anything else is dropped when read, so an id is always safe in an attribute.

```ts
export declare const ANCHOR_ID: RegExp;
```

### `Align`

Type. Import it from `@rathkit/rte-core`.

How a block's text lines up: left, centered, right or justified.

```ts
export type Align = "left" | "center" | "right" | "justify";
```

### `Behaviors`

Type. Import it from `@rathkit/rte-core`.

The behaviors in force for the kinds of container that have one (list item, definition entry, table cell); a kind with none uses the default.

```ts
export type Behaviors = Partial<Record<ContainerKind, ContainerBehavior>>;
```

### `Block`

Type. Import it from `@rathkit/rte-core`.

A block of the document: a paragraph, heading, list, definition list, table, quote (or collapsible section), code block, rule or embed.

```ts
export type Block = Paragraph | Heading | List | DefinitionList | Table | Quote | CodeBlock | Rule | Embed;
```

### `BlockKind`

Type. Import it from `@rathkit/rte-core`.

What a block is set to by `setBlockType`: a paragraph, or a heading of level 1 to 6.

```ts
export type BlockKind = {
    readonly type: "p";
} | {
    readonly type: "h";
    readonly level: 1 | 2 | 3 | 4 | 5 | 6;
};
```

### `COLOR_VALUE`

Constant. Import it from `@rathkit/rte-core`.

A color the model accepts: hex, a plain name, or rgb()/hsl(). Anything else is not a color.

```ts
export declare const COLOR_VALUE: RegExp;
```

### `COLUMN_WIDTH`

Constant. Import it from `@rathkit/rte-core`.

A column width the model accepts: a plain number with `px` or `%`. Anything else is not a width.

```ts
export declare const COLUMN_WIDTH: RegExp;
```

### `CONTENT_PROFILES`

Constant. Import it from `@rathkit/rte-core`.

The three profiles. `standard` is the default; `strict` is for hosts that take content from people they do not trust; `loose` for hosts that trust theirs.

```ts
export declare const CONTENT_PROFILES: Readonly<Record<ContentProfile, ContentPolicy>>;
```

### `CellBorder`

Interface. Import it from `@rathkit/rte-core`.

A line round all four sides of a cell.

```ts
export interface CellBorder {
    readonly style: "solid" | "dashed" | "dotted";
    /** In pixels, 1 to 8. */
    readonly width: number;
    readonly color: string;
}
```

### `ClipboardData`

Interface. Import it from `@rathkit/rte-core`.

What a paste or a drop carries: the HTML, the plain text, the raw rich text when the platform gives it, and every format the
clipboard offered.

```ts
export interface ClipboardData {
    readonly html?: string;
    readonly text?: string;
    /** Raw rich text, when the platform provides it. Never required. */
    readonly rtf?: string;
    /** Every format the clipboard offered, for handlers that look at more than the three above. */
    readonly types?: readonly string[];
}
```

### `CodeBlock`

Interface. Import it from `@rathkit/rte-core`.

A block of preformatted code: its text, and optionally its language.

```ts
export interface CodeBlock {
    readonly type: "pre";
    readonly text: string;
    /**
     * The language of the code, as a lowercase name such as `js` or `python` (letters, digits and `+ # . -`, at most 32). Written as
     * `<pre><code class="language-js">`. Absent: no language, written as a plain `<pre>`.
     */
    readonly lang?: string;
}
```

### `CommandContext`

Interface. Import it from `@rathkit/rte-core`.

What a command is given when it runs: the snapshot of the editor, and the means to change it as one history step.

```ts
export interface CommandContext {
    readonly snapshot: EditorSnapshot;
    /** Runs one edit as a single history step. Returns false when nothing changed or the editor is read-only. */
    apply(kind: string, op: (doc: Doc, sel: Selection) => EditResult): boolean;
    /** Moves back or forward one history step. False when there is none. */
    undo(): boolean;
    redo(): boolean;
    /** Chooses the marks for the text typed next at the caret. False when a range is selected or the editor is read-only. */
    setStoredMarks(marks: readonly Mark[]): boolean;
    /** Runs another command (one that falls back to a plugin's, say). False if there is none or it does nothing. */
    run(name: string, arg?: unknown): boolean;
    /** Reads HTML the way the editor does (with what its plugins taught the importer). */
    parseHtml(html: string): Doc;
    /** Keeps a plugin's own state with the editor (read it from `snapshot.plugins[id]`). Not an undo step. */
    setPluginState(id: string, value: unknown): void;
    focus(): void;
}
```

### `CommandDef`

Interface. Import it from `@rathkit/rte-core`.

A command a plugin adds: its name and label, whether it changes the document, what it does when it runs, and how its state
follows the snapshot.

```ts
export interface CommandDef<A = unknown, V = unknown> {
    /** Stable and namespaced: `format.bold`, `block.heading`, `history.undo`. Plugin commands start with the plugin id. */
    readonly name: string;
    /** A default label in English. Hosts translate it by name. */
    readonly label: string;
    /** Whether the command changes the document. Such commands are disabled in a read-only editor. Default true. */
    readonly mutates?: boolean;
    /** Runs the command. False means it does not apply here and nothing changed. */
    run(ctx: CommandContext, arg: A): boolean;
    /** The state the command reports. Must be pure and cheap. `enabled` and `active` default to true and false. */
    state?(snapshot: EditorSnapshot): {
        readonly enabled?: boolean;
        readonly active?: boolean;
        readonly value?: V;
    };
}
```

### `CommandRegistry`

Class. Import it from `@rathkit/rte-core`.

The commands of an editor by name: add one, ask whether one exists, list them, read the state of one, run one, and watch the state of one.

```ts
export declare class CommandRegistry {
    private readonly defs;
    private readonly cache;
    private readonly subscribers;
    private readonly engine;
    constructor(engine: Engine);
    register<A, V>(def: CommandDef<A, V>): Unsubscribe;
    has(name: string): boolean;
    list(): readonly {
        readonly name: string;
        readonly label: string;
    }[];
    /** The command's state for the current snapshot. The same object is returned until the state changes. */
    state(name: string): CommandState;
    /** Runs a command if it exists and is enabled. True when it changed something. */
    run(name: string, arg?: unknown): boolean;
    /** Calls back when the command's state changes, not on every edit. */
    subscribe(name: string, callback: (state: CommandState) => void): Unsubscribe;
    /** Called by the engine after a change: recomputes only commands someone is watching. */
    flush(): void;
}
```

### `CommandState`

Interface. Import it from `@rathkit/rte-core`.

What a command says about itself right now: whether it can run, whether it is on (bold at the caret), and its value (the current
heading level).

```ts
export interface CommandState<V = unknown> {
    readonly enabled: boolean;
    /** For example: bold at the caret, or the list type the caret is in. */
    readonly active: boolean;
    /** For example: the current heading level or link address. */
    readonly value?: V;
}
```

### `ContainerBehavior`

Interface. Import it from `@rathkit/rte-core`.

What a plugin does inside a kind of container it owns: Enter, Backspace at the start, and paste.

```ts
export interface ContainerBehavior {
    /**
     * Enter in a container of this kind, with the selection already removed. Undefined: use the default (a line break). For `li` it is
     * also asked about Enter in an empty paragraph that is a child of an item, with that paragraph's position; undefined there leaves
     * the default (another paragraph).
     */
    split?(doc: Doc, pos: Pos): EditResult | undefined;
    /** Backspace at the very start of a container of this kind. Undefined: use the default (join with the one before). */
    backspaceAtStart?(doc: Doc, pos: Pos): EditResult | undefined;
    /** Several blocks pasted into a container of this kind, with the text before and after the caret. Undefined: use the default. */
    insertBlocks?(doc: Doc, pos: Pos, blocks: readonly Block[], before: Inline[], after: Inline[]): EditResult | undefined;
    /**
     * Blocks pasted anywhere, before the selection is removed, so a plugin that owns a kind of container can see a selection that
     * spans several of them (a range of table cells). Asked of the `cell` behavior only. Undefined: the paste goes on as usual.
     */
    pasteOver?(doc: Doc, sel: Selection, blocks: readonly Block[]): EditResult | undefined;
    /**
     * Plain text pasted (with no HTML) while the selection is in a container of this kind, which the plugin may read as blocks instead
     * (text with tabs as table cells). Asked of the `cell` behavior only. Undefined: the text is pasted as it is.
     */
    pasteText?(text: string): readonly Block[] | undefined;
}
```

### `ContainerKind`

Type. Import it from `@rathkit/rte-core`.

The kinds of container a plugin can own. Paragraphs, headings and code blocks belong to the editor itself.

```ts
export type ContainerKind = "li" | "dt" | "dd" | "cell";
```

### `ContentLimits`

Interface. Import it from `@rathkit/rte-core`.

The limits on what is read.

```ts
export interface ContentLimits {
    /** Longest markup read, in characters. Longer is refused whole: nothing is read and `onLimit` is told. */
    readonly maxInputLength: number;
    /** Deepest nesting of elements. An element nested deeper is dropped and what is inside it stays at the deepest allowed level. */
    readonly maxDepth: number;
    /** Longest `data:` image address, in characters. 0 refuses every `data:` image. */
    readonly maxDataImageLength: number;
}
```

### `ContentOptions`

Type. Import it from `@rathkit/rte-core`.

What a host may say: a profile to start from, then single choices on top of it.

```ts
export type ContentOptions = {
    readonly profile?: ContentProfile;
} & Partial<ContentPolicy>;
```

### `ContentPolicy`

Interface. Import it from `@rathkit/rte-core`.

A profile: the limits and the choices a host makes.

```ts
export interface ContentPolicy extends ContentLimits {
    /** URL schemes a link may use besides relative and fragment addresses. */
    readonly linkSchemes: readonly string[];
    /** `semantic` keeps meaning only; `allowlist` also keeps text color, background and alignment. (Pasting is always `semantic`.) */
    readonly styles: "semantic" | "allowlist";
    /** Keep relative image addresses (`a.png`, `/a.png`) when pasting. Loading always keeps them. Default false in every profile. */
    readonly pasteRelativeImages: boolean;
}
```

### `ContentProfile`

Type. Import it from `@rathkit/rte-core`.

The name of a profile in `CONTENT_PROFILES`.

```ts
export type ContentProfile = "strict" | "standard" | "loose";
```

### `CopyFormatter`

Type. Import it from `@rathkit/rte-core`.

Gives the formats a copy, cut or drag writes besides the editor's own HTML and plain text: `{ "text/markdown": "..." }`.
Return a format the editor already writes (`text/plain`, `text/html`) to replace it. Return undefined to add nothing.
Called once per copy with the selected blocks; it must be quick and must not change the document.

```ts
export type CopyFormatter = (blocks: readonly Block[]) => Readonly<Record<string, string>> | undefined;
```

### `Counts`

Interface. Import it from `@rathkit/rte-core`.

The number of words and of characters (spaces included) in the document.

```ts
export interface Counts {
    readonly words: number;
    /** Characters including spaces. */
    readonly characters: number;
}
```

### `DEFAULT_MARKER`

Constant. Import it from `@rathkit/rte-core`.

The marker a list has when it names none: numbers for an ordered list, and a bullet by depth for the rest.

```ts
export declare const DEFAULT_MARKER: (type: "ul" | "ol", depth: number) => string;
```

### `DefinitionEntry`

Interface. Import it from `@rathkit/rte-core`.

One term or detail of a definition list, with its inline content.

```ts
export interface DefinitionEntry {
    /** A term (`dt`) or the detail that describes it (`dd`). */
    readonly kind: "term" | "detail";
    readonly content: readonly Inline[];
}
```

### `DefinitionList`

Interface. Import it from `@rathkit/rte-core`.

A definition list: terms and the details that describe them, in order.

```ts
export interface DefinitionList {
    readonly type: "dl";
    readonly entries: readonly DefinitionEntry[];
}
```

### `DialogProblem`

Interface. Import it from `@rathkit/rte-core`.

What a dialog's own check found wrong: the words in English, a message id that translates them, and the field they are about, if one.

```ts
export interface DialogProblem {
    readonly message: string;
    readonly key?: string;
    readonly field?: string;
}
```

### `Direction`

Type. Import it from `@rathkit/rte-core`.

Which way a block reads. Absent means it follows its surroundings.

```ts
export type Direction = "ltr" | "rtl";
```

### `Doc`

Interface. Import it from `@rathkit/rte-core`.

The document: a list of blocks. It is a plain, read-only value, and every edit makes a new one.

```ts
export interface Doc {
    readonly blocks: readonly Block[];
}
```

### `EditResult`

Interface. Import it from `@rathkit/rte-core`.

What an editing operation returns: the new document and the selection to use after it.

```ts
export interface EditResult {
    readonly doc: Doc;
    readonly selection: Selection;
}
```

### `EditorHandle`

Type. Import it from `@rathkit/rte-core`.

What a plugin sees of the editor: the same object a host gets, nothing more.

```ts
export type EditorHandle = Pick<Engine, "snapshot" | "apply" | "commands" | "subscribe" | "select" | "keymap" | "warn" | "report" | "importOptions" | "ui">;
```

### `EditorSnapshot`

Interface. Import it from `@rathkit/rte-core`.

The state of the editor at one moment: the document, the selection, whether it is read-only or focused, and a version that goes
up on every change.

```ts
export interface EditorSnapshot {
    /** Goes up on every change to the document, selection, read-only or focus state. */
    readonly version: number;
    readonly doc: Doc;
    readonly selection: Selection;
    readonly readOnly: boolean;
    readonly focused: boolean;
    readonly canUndo: boolean;
    readonly canRedo: boolean;
    /** Marks the next typed text takes, chosen with the caret in place (bold switched on before typing). Undefined when none are chosen here. */
    readonly storedMarks: readonly Mark[] | undefined;
    /** State that plugins keep with the editor (a search in progress, say), by plugin id. Not part of the document and not in the history. */
    readonly plugins: Readonly<Record<string, unknown>>;
}
```

### `Embed`

Interface. Import it from `@rathkit/rte-core`.

A page or a video from an approved provider, shown in a frame. It sits between paragraphs, at the top level only; it has no text, and
the caret is placed before and after it. It holds an address, never markup.

```ts
export interface Embed {
    readonly type: "embed";
    /** The address of the player, `https` only. Written only if it still passes the approved providers. */
    readonly src: string;
    /** The frame's accessible name. */
    readonly title: string;
    /** The shape of the frame. Absent: 16:9. */
    readonly ratio?: "16:9" | "4:3" | "1:1";
    /** What the frame shows, as plain text. */
    readonly caption?: string;
}
```

### `Engine`

Class. Import it from `@rathkit/rte-core`.

The editor without a page: the document, the selection and the history, the commands, keys and interface items, and the hooks
plugins use. `createEngine` makes one; `Editor` in `@rathkit/rte-core/dom` draws one on a page.

```ts
export declare class Engine {
    /** The commands, by name: run one, read its state, or watch it. */
    readonly commands: CommandRegistry;
    /** The key bindings, by chord. */
    readonly keymap: Keymap;
    /** Interface items that plugins and the editor offer, by place. Read by a user interface; the engine never draws them. */
    readonly ui: UiRegistry;
    /** Handlers that see the raw clipboard before the built-in paste handling does. */
    readonly pasteHandlers: PasteHandler[];
    /** How plugins want Enter, Backspace and paste to work in the containers they own. Empty without plugins. */
    readonly behaviors: Behaviors;
    private readonly textTriggers;
    /** Plugins that change pasted blocks before they go in. */
    readonly pasteTransforms: PasteTransform[];
    /** Plugins that add formats to what copy, cut and drag write. */
    readonly copyFormatters: CopyFormatter[];
    /** Plugins that keep the document consistent after every edit (footnotes keep their notes with their references). */
    readonly normalizers: Normalizer[];
    /** Plugins that turn pasted and dropped files into blocks. */
    readonly fileHandlers: FileHandler[];
    /** How HTML is imported here: what plugins have added (an SVG cleaner, recognizers). Pass it to the importer. */
    readonly importOptions: {
        -readonly [K in keyof ImportOptions]: ImportOptions[K];
    } & {
        recognizers: NonNullable<ImportOptions["recognizers"]>;
    };
    /** How HTML is written here: what plugins have asked for (lazy and fluid images). Pass it to the exporter. */
    readonly exportOptions: {
        -readonly [K in keyof ExportOptions]: ExportOptions[K];
    };
    private doc;
    private sel;
    private undoStack;
    private redoStack;
    private lastKind;
    private pluginState;
    private stored;
    private readOnlyMode;
    private focusedState;
    private escaped;
    private version;
    private current;
    private notified;
    private scheduled;
    private readonly listeners;
    private readonly selectors;
    private readonly hooks;
    private readonly plugins;
    private readonly beforeAccess;
    private readonly focusRequest;
    private readonly maxLength;
    private readonly onMaxLength;
    /** Reports a problem on the one channel (`onWarning`; the console when there is none). Never throws. */
    readonly report: (warning: Warning) => void;
    /** What a plugin says to the developer: reported with the code `plugin-message`. */
    readonly warn: (message: string) => void;
    constructor(options?: EngineOptions);
    /** The current state. A new object after every change, the same object until then. */
    get snapshot(): EditorSnapshot;
    /** Words and characters in the whole document and in the selection (zero for a caret). Worked out when asked, once per state. */
    counts(): {
        readonly document: Counts;
        readonly selection: Counts;
    };
    private countsAt;
    get document(): Doc;
    get selection(): Selection;
    get readOnly(): boolean;
    get canUndo(): boolean;
    get canRedo(): boolean;
    /** The marks chosen for the next typed text, while the caret is still where they were chosen. */
    get storedMarks(): readonly Mark[] | undefined;
    private makeSnapshot;
    private commit;
    private flush;
    /** Called before a command or edit reads the selection, so a host can bring it up to date. */
    refresh(): void;
    requestFocus(): void;
    /**
     * Runs one edit against the current document and selection as a single history step. Neighbouring edits of the same
     * `kind` ("type", "delete") share one step. False when nothing changed, or when the editor is read-only.
     */
    apply(kind: string, op: (doc: Doc, sel: Selection) => EditResult, join?: boolean): boolean;
    /** Lets the normalizers put right what an edit left, so the repair is part of the same history step. */
    private settle;
    /** Sets the selection without making a history step. Nothing happens if it is the selection already. */
    setSelection(selection: Selection): void;
    /** Keeps a plugin's own state with the editor, so commands and interfaces read it from the snapshot. Changes the snapshot; not an undo step. */
    setPluginState(id: string, value: unknown): void;
    /** Chooses the marks for the text typed next at the caret. False when a range is selected or the editor is read-only. */
    setStoredMarks(marks: readonly Mark[]): boolean;
    setFocused(focused: boolean): void;
    setReadOnly(readOnly: boolean): void;
    /** Replaces the whole document and empties the history. */
    setDocument(doc: Doc, selection?: Selection): void;
    undo(): boolean;
    redo(): boolean;
    private restore;
    /** Calls back once per turn of the event loop in which anything changed. */
    subscribe(listener: Listener): Unsubscribe;
    /** Calls back when a selected part of the state changes, not on every change. */
    select<T>(selector: (snapshot: EditorSnapshot) => T, onChange: (value: T) => void, equals?: (a: T, b: T) => boolean): Unsubscribe;
    /** For the host that draws the page: called at once, inside the change, with what changed. */
    onTransaction(hook: (snapshot: EditorSnapshot, previous: EditorSnapshot, change: Change) => void): Unsubscribe;
    /** Runs the command bound to a key event. True when a command ran and changed something, so the event should be stopped. */
    handleKey(event: KeyEventLike): boolean;
    /**
     * Gives the text typed next to the caret to the plugins that watch for it (a list shortcut, say). Returns the result of the
     * first one that takes over, or undefined when none does and the text should be inserted as usual.
     */
    triggerText(typed: string): TriggerResult | undefined;
    /**
     * Runs `fn` for a plugin or a listener. A throw is reported (`plugin-failed`, or `code`) and `fallback` is used instead; it is never
     * passed on, so one plugin's failure cannot stop the editor or the plugins after it.
     */
    attempt<T>(plugin: string | undefined, where: string, fn: () => T, fallback: (() => T) | undefined, code?: "plugin-failed" | "listener-failed"): T;
    /** Adds a plugin. Returns a function that takes everything it added away again. A plugin that throws while starting is left out and reported. */
    use(plugin: Plugin): Unsubscribe;
}
```

### `EngineOptions`

Interface. Import it from `@rathkit/rte-core`.

What `createEngine` takes: a starting document, whether it is read-only, the platform that decides what `Mod` means in a key
chord, and where warnings go.

```ts
export interface EngineOptions {
    readonly doc?: Doc;
    readonly readOnly?: boolean;
    /** Decides what `Mod` means in key chords. Detected from the environment when not given. */
    readonly platform?: Platform;
    /** Called with warnings meant for developers, such as two plugins claiming one key. Default: the console. */
    readonly onWarning?: (warning: Warning) => void;
    /** The host calls this before the engine reads state it also tracks elsewhere (a DOM selection, say). */
    readonly beforeAccess?: () => void;
    /** Asked to put the keyboard focus in the editor. */
    readonly focus?: () => void;
    /**
     * The most text the document may hold, in characters (spaces and line breaks count, an image counts as one). An edit that would
     * make it longer than this is not done; one that does not make it longer always is, so a document that already is over the limit
     * can still be cut down. `onMaxLength` is told when an edit is refused.
     */
    readonly maxLength?: number;
    readonly onMaxLength?: (info: {
        readonly limit: number;
        readonly wouldBe: number;
    }) => void;
    /**
     * What is kept and what is dropped when HTML is read (loading, `setHtml`, pasting): a profile (`strict`, `standard` or `loose`)
     * and single choices on top of it. See docs/CONTENT-POLICY.md. Default: the `standard` profile.
     */
    readonly content?: ContentOptions;
}
```

### `ExportOptions`

Interface. Import it from `@rathkit/rte-core`.

How HTML is written, beyond the document itself. What a plugin asks for (the images plugin's `lazyImages` and `fluidImages`) is in the engine's `exportOptions`.

```ts
export interface ExportOptions {
    /** Write `loading="lazy" decoding="async"` on images, so a page that shows the HTML loads them as they are scrolled to. */
    readonly lazyImages?: boolean;
    /** Write `max-width: 100%; height: auto;` on images, so they shrink to fit a narrow screen; their width and height attributes stay, so no space jumps. */
    readonly fluidImages?: boolean;
    /** A document that is one plain paragraph is written without its `<p>` (the modes plugin sets it). */
    readonly inline?: boolean;
}
```

### `Field`

Interface. Import it from `@rathkit/rte-core`.

One value a dialog asks for. A `url` field is checked against the editor's link schemes before the command runs; `textarea` is
text on several lines (Enter makes a new line there, Ctrl+Enter or Cmd+Enter submits).

```ts
export interface Field {
    readonly name: string;
    readonly type: "text" | "url" | "number" | "color" | "choice" | "checkbox" | "textarea";
    readonly label: string;
    readonly required?: boolean;
    readonly choices?: readonly FieldChoice[];
    /**
     * The name of a command whose state `value` is a list of choices (`FieldChoice[]`), read each time the dialog opens: choices that
     * depend on the document, such as its headings. When the command is missing or the list is empty, the field is not shown.
     */
    readonly choicesFrom?: string;
    /** Choosing a value writes it into this other field (a list of places that fills in an address, say) instead of being a value of its own. */
    readonly fills?: string;
}
```

### `FieldChoice`

Interface. Import it from `@rathkit/rte-core`.

One choice of a `choice` field.

```ts
export interface FieldChoice {
    readonly value: string;
    readonly label: string;
}
```

### `Heading`

Interface. Import it from `@rathkit/rte-core`.

A heading of level 1 to 6, with its inline content, its anchor, its alignment and its direction.

```ts
export interface Heading {
    readonly type: "h";
    readonly level: 1 | 2 | 3 | 4 | 5 | 6;
    readonly content: readonly Inline[];
    /** The heading's anchor: a link to `#id` leads here. See `ANCHOR_ID`. */
    readonly id?: string;
    readonly align?: Align;
    readonly dir?: Direction;
    /** How far the block is moved in from its start edge: whole steps of 2em, 1 to 8. Absent means not at all. */
    readonly indent?: number;
    /** A named block style: one class name from the host's list (the presets plugin). Absent: none. */
    readonly class?: string;
}
```

### `IconName`

Type. Import it from `@rathkit/rte-core`.

The name of an icon. What it looks like is up to whoever draws it.

```ts
export type IconName = string;
```

### `Image`

Interface. Import it from `@rathkit/rte-core`.

An image: its address, its description and size, and how it sits among text.

```ts
export interface Image {
    readonly type: "image";
    readonly src: string;
    readonly alt?: string;
    readonly width?: number;
    readonly height?: number;
    /** How the image sits among text: floated to one side with text wrapping round it, or on a line of its own in the middle. Absent: in the line. */
    readonly align?: ImageAlign;
    /** A caption. Written (as a figure) only for an image alone in its paragraph. */
    readonly caption?: string;
}
```

### `ImageAlign`

Type. Import it from `@rathkit/rte-core`.

How an image sits among text: floated left or right with the text wrapping round it, or on a line of its own in the middle.

```ts
export type ImageAlign = "left" | "right" | "center";
```

### `ImportOptions`

Interface. Import it from `@rathkit/rte-core`.

How HTML is read into a document: the SVG cleaner, recognizers for a source's markup, the class names, font values and frames to
keep, and the content policy.

```ts
export interface ImportOptions {
    /**
     * Cleans an SVG data address and returns a safe one, or undefined to refuse it. Without this, SVG images are refused:
     * SVG can run script and load files, so it is never passed through as it came.
     */
    readonly sanitizeSvg?: ((dataUrl: string) => string | undefined) | undefined;
    /** Recognizers for markup from particular sources, tried in order. */
    readonly recognizers?: readonly ImportRecognizer[];
    /**
     * Which `iframe` markup becomes an embed (the embeds plugin sets it): asked with the frame's `src`, `title` and `style` as the
     * markup gave them, it answers the embed to make, or undefined to drop the frame. Without it every `iframe` is dropped. Whatever it
     * answers, the core keeps the embed only if its address is plain `https`.
     */
    readonly embedFrame?: ((frame: EmbedFrame) => Embed | undefined) | undefined;
    /**
     * Which class names a block, or a span of text, keeps (the presets plugin sets it): asked with the tag (`p`, `h1` to `h6`, `ul`, `ol`, `table`, `span`)
     * and each name in its `class`, in order; the first it accepts is kept. Without it no class is kept.
     */
    readonly blockClass?: ((tag: string, name: string) => boolean) | undefined;
    /**
     * The font family or size a span keeps (the fonts plugin sets it): asked with `family` or `size` and the value as the markup gave it, it
     * answers the value from the host's list to keep (for a size, the nearest), or undefined to drop it. Without it no font is kept.
     */
    readonly fontValue?: ((property: "family" | "size", raw: string) => string | undefined) | undefined;
    /**
     * `semantic` keeps only meaning (bold, italic, underline, strike, super/subscript, list markers, spans).
     * `allowlist` also keeps text color, background color and alignment. Paste uses `semantic`.
     */
    readonly styles?: "semantic" | "allowlist";
    /** URL schemes a link may use besides relative and fragment addresses. */
    readonly linkSchemes?: readonly string[];
    /**
     * Give a link whose address starts with a host name (`www.example.com/a`, `example.com`) an `https://` scheme, instead of keeping
     * it as a relative address that would point into the page's own site. Default false; pasting turns it on.
     */
    readonly addLinkScheme?: boolean;
    /** Keep empty paragraphs. Content that is loaded keeps them; pasted content does not. */
    readonly keepEmptyBlocks?: boolean;
    /** Keep the anchors of paragraphs and headings (`id`, and `<a id>` or `<a name>` in them). Default true; pasting turns it off, since another page's ids mean nothing here. */
    readonly keepIds?: boolean;
    /** Largest `data:` image address, in characters. 0 refuses every `data:` image. Default 12 million. */
    readonly maxDataImageLength?: number;
    /** Longest markup read, in characters. Longer markup is refused whole: nothing is read, `onLimit` is told. Default 50 million. */
    readonly maxInputLength?: number;
    /** Keep an image whose address is relative (`a.png`, `/a.png`). Default true; pasting turns it off (see `pasteRelativeImages`). */
    readonly relativeImages?: boolean;
    /** Keep relative image addresses when pasting. Default false: a pasted `/path` would be fetched from the page's own origin. */
    readonly pasteRelativeImages?: boolean;
    /** Deepest element nesting read; deeper elements are left out and their content kept. Default 100. */
    readonly maxDepth?: number;
    /** Told when reading failed for a reason in the reader or a recognizer: the content is then left out and nothing is thrown. */
    readonly onError?: (error: unknown) => void;
    /** Told when markup was refused for being longer than `maxInputLength`. */
    readonly onLimit?: (info: {
        readonly limit: "maxInputLength";
        readonly max: number;
        readonly length: number;
    }) => void;
}
```

### `Inline`

Type. Import it from `@rathkit/rte-core`.

What the content of a block is made of: a run of text, a line break, an image or a footnote reference.

```ts
export type Inline = TextRun | LineBreak | Image | Note;
```

### `ItemChild`

Type. Import it from `@rathkit/rte-core`.

What a list item may hold besides its own text. Tables and definition lists are not allowed in an item.

```ts
export type ItemChild = List | Paragraph | Heading | CodeBlock | Quote | Rule;
```

### `KeyBinding`

Interface. Import it from `@rathkit/rte-core`.

A key chord and the command it runs, with an optional argument. A binding marked `stack` shares its chord with others that say so.

```ts
export interface KeyBinding {
    /** A chord such as `Mod-b`, `Mod-Shift-z`, `Tab` or `Shift-Tab`. `Mod` is Command on Apple platforms and Control elsewhere. */
    readonly key: string;
    readonly command: string;
    readonly arg?: unknown;
    /**
     * The chord may be shared. Bindings that all say so are tried in the order they were added, until one of their commands does something;
     * Tab is shared this way by lists and tables.
     */
    readonly stack?: boolean;
}
```

### `KeyEventLike`

Interface. Import it from `@rathkit/rte-core`.

What a key press needs to be matched to a chord: the key, and whether Ctrl, Meta, Alt and Shift are down. A browser `KeyboardEvent` fits.

```ts
export interface KeyEventLike {
    readonly key: string;
    readonly ctrlKey: boolean;
    readonly metaKey: boolean;
    readonly altKey: boolean;
    readonly shiftKey: boolean;
}
```

### `Keymap`

Class. Import it from `@rathkit/rte-core`.

The key bindings of an editor: add, override and remove them, turn a written chord into its canonical form, find the chord of a
command, and the chord of a key press.

```ts
export declare class Keymap {
    private bindings;
    private readonly platform;
    private readonly warn;
    constructor(platform: Platform, warn: (message: string) => void);
    /** Turns a written chord into its canonical form: modifiers in a fixed order, `Mod` resolved, single letters lower case. */
    normalize(chord: string): string;
    /** The canonical chord an event makes. */
    chordOf(event: KeyEventLike): string;
    /** Adds a binding from the editor or a plugin. If the chord is taken, the first one keeps it and a warning says so. */
    add(binding: KeyBinding, source?: string): void;
    /** The host's own choice: rebind a chord, or unbind it with `command: null`. This always wins. */
    override(binding: {
        readonly key: string;
        readonly command: string | null;
        readonly arg?: unknown;
    }): void;
    remove(command: string): void;
    /** Every binding, so a UI can show shortcuts in tooltips and a help dialog. */
    list(): readonly KeyBinding[];
    /** The first chord bound to a command, written for people: "Ctrl+B", "⌘B". */
    shortcutFor(command: string): string | undefined;
    /** The first chord bound to a command, written for `aria-keyshortcuts`: "Control+B", "Meta+Shift+Z". */
    ariaShortcut(command: string): string | undefined;
    /** Every binding for the chord of an event, in the order added: more than one only when they share it. */
    findAll(event: KeyEventLike): KeyBinding[];
    find(event: KeyEventLike): KeyBinding | undefined;
}
```

### `LINK_REL`

Constant. Import it from `@rathkit/rte-core`.

The link types (`rel`) a link may carry. Others are dropped when read (`noopener noreferrer` too: they are written for a new tab).

```ts
export declare const LINK_REL: RegExp;
```

### `LineBreak`

Interface. Import it from `@rathkit/rte-core`.

A line break inside a block (`<br>`), or, in a list item, the break between two paragraphs of the item.

```ts
export interface LineBreak {
    readonly type: "br";
    /** In a list item: a break between two paragraphs of the item, written as `</p><p>`, not as `<br>`. */
    readonly paragraph?: true;
}
```

### `LinkMark`

Type. Import it from `@rathkit/rte-core`.

A link mark.

```ts
export type LinkMark = Extract<Mark, {
    type: "link";
}>;
```

### `List`

Interface. Import it from `@rathkit/rte-core`.

A bulleted (`ul`) or numbered (`ol`) list of items, or the document's list of footnotes.

```ts
export interface List {
    readonly type: "ul" | "ol";
    readonly start?: number;
    /** A CSS list-style-type keyword such as `circle` or `lower-alpha`. Absent means the default for the depth. */
    readonly style?: string;
    /** The footnotes of the document: a numbered list whose items are the notes, kept in the order of their references. */
    readonly notes?: true;
    readonly items: readonly ListItem[];
    /** A named block style: one class name from the host's list (the presets plugin). Absent: none. */
    readonly class?: string;
}
```

### `ListItem`

Interface. Import it from `@rathkit/rte-core`.

One item of a list: its own inline content, and what follows it (nested lists, paragraphs, headings and the like).

```ts
export interface ListItem {
    readonly content: readonly Inline[];
    /**
     * What follows the item's own text, in order: nested lists, and also paragraphs, headings, code, quotes and rules. A paragraph
     * that follows the text with nothing between is not a child but a paragraph break inside `content` (`br` with `paragraph`);
     * a paragraph is a child only after another child (text, code, then more text).
     */
    readonly children: readonly ItemChild[];
    /** Present when the item is a task: whether it is done. Absent for an ordinary item. */
    readonly checked?: boolean;
    /** In a notes list: the id of the reference this note belongs to. */
    readonly id?: string;
    /**
     * Set on an item that has no text and holds only a nested list, and shows no marker of its own: the nested list sits under it
     * without a bullet or number above it. Without this an item with no text still shows its marker. Ignored once the item has text.
     */
    readonly bare?: true;
}
```

### `MAX_INDENT`

Constant. Import it from `@rathkit/rte-core`.

The most a block can be indented, in steps.

```ts
export declare const MAX_INDENT = 8;
```

### `Mark`

Type. Import it from `@rathkit/rte-core`.

Formatting on a run of text: bold, italic, underline, strike, code, superscript, subscript, highlight, a link, a color, a
background, a class, or a font family or size.

```ts
export type Mark = {
    readonly type: "bold" | "italic" | "underline" | "strike" | "code" | "sup" | "sub" | "highlight";
} | {
    readonly type: "link";
    readonly href: string; /** Opens in a new tab (written with `rel="noopener noreferrer"`). */
    readonly newTab?: boolean;
    /** Words a browser shows as a tip over the link. */ readonly title?: string;
    /** Link types (`rel`), space separated, from `LINK_REL`. `noopener noreferrer` are written for a new tab, and never stored. */ readonly rel?: string;
}
/** `class`: a named inline style, one class name from the host's list (the presets plugin), written as `<span class>`. */
 | {
    readonly type: "color" | "background" | "class";
    readonly value: string;
}
/** `fontFamily` and `fontSize`: a value from the host's list (the fonts plugin), written as `<span style="font-family">` and `font-size`. */
 | {
    readonly type: "fontFamily" | "fontSize";
    readonly value: string;
};
```

### `MarkType`

Type. Import it from `@rathkit/rte-core`.

The name of a kind of mark: `bold`, `link` and the rest.

```ts
export type MarkType = Mark["type"];
```

### `NOTE_ID`

Constant. Import it from `@rathkit/rte-core`.

What an id of a note may be. Anything else is replaced when read, so an id is always safe in an attribute.

```ts
export declare const NOTE_ID: RegExp;
```

### `Normalizer`

Type. Import it from `@rathkit/rte-core`.

Puts right what an edit left, such as a footnote whose reference was deleted. Runs after every edit that changes the document, on
the result, and returns the document and selection to use; the repair is part of the same undo step. It must be quick, and
must return the same document when there is nothing to put right.

```ts
export type Normalizer = (doc: Doc, selection: Selection) => EditResult;
```

### `Note`

Interface. Import it from `@rathkit/rte-core`.

A footnote reference: one character in the text, shown as the note's number. The note itself is an item of the document's notes
list (`List.notes`) with the same `id`. Numbers are never stored: they come from the order of the references.

```ts
export interface Note {
    readonly type: "note";
    readonly id: string;
}
```

### `Ops`

Type. Import it from `@rathkit/rte-core`.

The type of `ops`, the editing toolkit handed to plugins.

```ts
export type Ops = typeof ops;
```

### `PLUGIN_API_VERSION`

Constant. Import it from `@rathkit/rte-core`.

The version of the plugin API this editor has. A plugin says which versions it supports, and a mismatch fails when it is added.

```ts
export declare const PLUGIN_API_VERSION = 1;
```

### `Paragraph`

Interface. Import it from `@rathkit/rte-core`.

A paragraph: inline content, with an optional anchor, alignment, direction and indent.

```ts
export interface Paragraph {
    readonly type: "p";
    readonly content: readonly Inline[];
    /** The block's anchor: a link to `#id` leads here. See `ANCHOR_ID`. */
    readonly id?: string;
    readonly align?: Align;
    readonly dir?: Direction;
    /** How far the block is moved in from its start edge: whole steps of 2em, 1 to 8. Absent means not at all. */
    readonly indent?: number;
    /** A named block style: one class name from the host's list (the presets plugin). Absent: none. */
    readonly class?: string;
}
```

### `PasteHandler`

Type. Import it from `@rathkit/rte-core`.

Returns blocks to insert, or undefined to let the next handler (and finally the built-in one) try.

```ts
export type PasteHandler = (data: ClipboardData) => readonly Block[] | undefined;
```

### `Path`

Type. Import it from `@rathkit/rte-core`.

Where a container of text is in the document: the index of each block on the way down.

```ts
export type Path = readonly number[];
```

### `Platform`

Type. Import it from `@rathkit/rte-core`.

Which key convention to use: `apple` (Command is `Mod`) or `other` (Control is `Mod`).

```ts
export type Platform = "apple" | "other";
```

### `Plugin`

Interface. Import it from `@rathkit/rte-core`.

A plugin: an `id`, the plugin API versions it supports, a `setup` function that is given the host, and optionally a part that
draws on the page.

```ts
export interface Plugin {
    /** Unique and namespaced: `rathkit.table`, `acme.mentions`. Command names should start with it. */
    readonly id: string;
    /** The plugin API versions it supports: `1`, `1.x`, or a range such as `>=1 <3`. A mismatch fails when it is added. */
    readonly api: string;
    /** Called once when the plugin is added, with the host. What it returns is called when the plugin is removed. */
    setup(host: PluginHost): void | Unsubscribe;
    /** Only in a browser: the part that draws and handles things on the page (table handles, say). The engine never calls it. */
    readonly view?: ViewExtension;
}
```

Example:

```ts
import { createEngine, exportHtml, type Plugin } from "@rathkit/rte-core";
import assert from "node:assert/strict";

const hello: Plugin = {
  id: "acme.hello",
  api: ">=1 <2",
  setup(host) {
    host.command({
      name: "acme.hello",
      label: "Say hello",
      run: (ctx) => ctx.apply("hello", (doc, selection) => host.ops.insertText(doc, selection, "Hello")),
    });
    host.keybinding({ key: "Mod-Shift-h", command: "acme.hello" });
  },
};

const engine = createEngine();
engine.use(hello);
assert.equal(engine.commands.run("acme.hello"), true);
assert.equal(exportHtml(engine.document), "<p>Hello</p>");
```

### `PluginHost`

Interface. Import it from `@rathkit/rte-core`.

What a plugin is handed when it is set up, and what it can add: commands, keys, paste and copy hooks, repairs, import and export
options, interface items.

```ts
export interface PluginHost {
    /** What the plugin sees of the editor: the snapshot, `apply`, the commands and the rest of `EditorHandle`. */
    readonly editor: EditorHandle;
    /** The editing operations, so a plugin does not import the editor to use them. */
    readonly ops: Ops;
    /** Adds a named command. Removing the plugin removes it. */
    command<A, V>(def: CommandDef<A, V>): void;
    /** Binds a key chord to a command. Two plugins claiming one chord give a warning and the first keeps it, unless both say `stack`. */
    keybinding(binding: KeyBinding): void;
    /** Sees the raw clipboard before anything is cleaned; the first handler to return blocks takes the paste. */
    pasteHandler(handler: PasteHandler): void;
    /** Adds a repair that runs after every edit that changes the document. */
    normalize(normalizer: Normalizer): void;
    /** Adds formats to what copy, cut and drag write to the clipboard. Later plugins win when two give the same type. */
    copyFormat(formatter: CopyFormatter): void;
    /** Takes over Enter, Backspace at the start, and paste inside a kind of container the plugin owns (list items, definition entries, table cells). One plugin per kind. */
    behavior(kind: ContainerKind, behavior: ContainerBehavior): void;
    /** Watches typed text before it is inserted, to turn a shortcut into something else. */
    textTrigger(trigger: TextTrigger): void;
    /**
     * Adds to how HTML is imported everywhere (loading, paste, drop): an SVG cleaner, recognizers for a source's markup, the class names
     * blocks may keep, the font values a span may keep, the frames that become embeds. The last plugin to give `blockClass`, `fontValue` or `embedFrame` sets it.
     */
    importOptions(options: Pick<ImportOptions, "sanitizeSvg" | "recognizers" | "blockClass" | "fontValue" | "embedFrame">): void;
    /** Asks for how HTML is written everywhere (getHtml, copy): the images plugin uses it for `lazyImages` and `fluidImages`. */
    exportOptions(options: ExportOptions): void;
    /** Changes pasted blocks before they are inserted. */
    pasteTransform(transform: PasteTransform): void;
    /** Handles pasted and dropped files. */
    fileHandler(handler: FileHandler): void;
    /** Puts an item in a place a user interface can read, such as the main toolbar. The item names a command; it holds no markup. */
    ui(slot: UiSlot, item: UiItem): void;
}
```

### `Pos`

Interface. Import it from `@rathkit/rte-core`.

A position in the document: a path to a container of text, and a character offset in it.

```ts
export interface Pos {
    readonly path: Path;
    /** Characters from the start of the container's text. A line break and an image each count as one. */
    readonly offset: number;
}
```

### `Quote`

Interface. Import it from `@rathkit/rte-core`.

A quote of blocks, or, when it has an open state, a collapsible section (`details`).

```ts
export interface Quote {
    readonly type: "quote";
    readonly blocks: readonly Block[];
    /**
     * Set when the block is a collapsible section (`<details>`) and not a quote: whether it shows its content. Its first block, a
     * paragraph, is the summary that is always shown (`<summary>`); the blocks after it are the content.
     */
    readonly details?: "open" | "closed";
}
```

### `ROW_HEIGHT`

Constant. Import it from `@rathkit/rte-core`.

A row height the model accepts: a plain number with `px`.

```ts
export declare const ROW_HEIGHT: RegExp;
```

### `Rule`

Interface. Import it from `@rathkit/rte-core`.

A horizontal rule.

```ts
export interface Rule {
    readonly type: "hr";
}
```

### `RuleAt`

Interface. Import it from `@rathkit/rte-core`.

A horizontal rule: where it is, and how many containers come before it in reading order.

```ts
export interface RuleAt {
    readonly path: Path;
    readonly before: number;
}
```

### `SLOTS`

Constant. Import it from `@rathkit/rte-core`.

The places items can go. Others may be used; these are the ones the editor itself reads.

```ts
export declare const SLOTS: {
    readonly toolbar: "toolbar.main";
    readonly floating: "toolbar.floating";
    readonly context: "menu.context";
    readonly slash: "menu.slash";
    readonly status: "statusbar";
};
```

### `SelectedImage`

Interface. Import it from `@rathkit/rte-core`.

The image that is selected, with where it is.

```ts
export interface SelectedImage {
    readonly path: Path;
    /** Where the image is in the text of its paragraph (or cell, or item). */
    readonly offset: number;
    readonly image: Image;
}
```

### `Selection`

Interface. Import it from `@rathkit/rte-core`.

The selection: an anchor and a focus, the two ends of a range. A caret has both at the same position.

```ts
export interface Selection {
    readonly anchor: Pos;
    readonly focus: Pos;
}
```

### `Table`

Interface. Import it from `@rathkit/rte-core`.

A table: rows of cells, with optional column widths, a caption and a header row and column.

```ts
export interface Table {
    readonly type: "table";
    readonly rows: readonly (readonly TableCell[])[];
    /** The width of each column of the grid as a CSS length in `px` or `%`, or null for automatic. Absent when every column is automatic. */
    readonly widths?: readonly (string | null)[];
    /** The least height of each row of the grid in `px`, or null for automatic. Absent when every row is automatic. */
    readonly heights?: readonly (string | null)[];
    /** The caption, as plain text: what the table is about, and its name to assistive technology. Written as `<caption>`. */
    readonly caption?: string;
    /** The width of the whole table, in the form `COLUMN_WIDTH` accepts. Absent: as wide as its content needs. */
    readonly width?: string;
    /** Where a table narrower than the page sits. Absent: at the start. */
    readonly align?: "center" | "right";
    /** A named block style: one class name from the host's list (the presets plugin). Absent: none. */
    readonly class?: string;
}
```

### `TableCell`

Interface. Import it from `@rathkit/rte-core`.

One cell of a table: its blocks, the columns and rows it spans, whether it is a header, and its background, border and alignment.

```ts
export interface TableCell {
    readonly header: boolean;
    readonly colspan: number;
    readonly rowspan: number;
    readonly blocks: readonly Block[];
    /** The color behind the cell. */
    readonly background?: string;
    /**
     * The line round all four sides: a line, or null for explicitly none (which hides the lines a stylesheet would draw). Absent means
     * not said. Where the sides differ, `borders` says which have a line instead and this is absent.
     */
    readonly border?: CellBorder | null;
    readonly borders?: {
        readonly top?: CellBorder | null;
        readonly right?: CellBorder | null;
        readonly bottom?: CellBorder | null;
        readonly left?: CellBorder | null;
    };
    /** Where the content sits from top to bottom. Absent: as the stylesheet says. Left and right are the alignment of the paragraphs in the cell. */
    readonly valign?: "top" | "middle" | "bottom";
}
```

### `TextRun`

Interface. Import it from `@rathkit/rte-core`.

A piece of text and the marks on it.

```ts
export interface TextRun {
    readonly type: "text";
    readonly text: string;
    readonly marks: readonly Mark[];
}
```

### `TextTrigger`

Type. Import it from `@rathkit/rte-core`.

Runs when text is typed, before it is inserted. Return a result to take over (the typed text is then not inserted).

```ts
export type TextTrigger = (doc: Doc, sel: Selection, typed: string) => TriggerResult | undefined;
```

### `UiItem`

Type. Import it from `@rathkit/rte-core`.

An item a plugin or the editor puts in a slot for a user interface to draw: a button, a toggle, a menu and the like. It names a
command and holds no markup.

```ts
export type UiItem = (Placement & {
    readonly kind: "button";
    readonly command: string;
    readonly arg?: unknown;
    readonly icon?: IconName;
    readonly label?: string;
    readonly swatch?: string;
})
/** Like a button, but it shows whether the command is active (`aria-pressed`). */
 | (Placement & {
    readonly kind: "toggle";
    readonly command: string;
    readonly arg?: unknown;
    readonly icon?: IconName;
    readonly label?: string;
    readonly swatch?: string;
}) | (Placement & {
    readonly kind: "menu";
    readonly label: string;
    readonly icon?: IconName;
    readonly items: readonly UiItem[];
})
/** Choose one of several values;
```

### `UiRegistry`

Class. Import it from `@rathkit/rte-core`.

The interface items of an editor by slot: add and remove them, read a slot, and watch for changes.

```ts
export declare class UiRegistry {
    private readonly slots;
    private readonly listeners;
    /** Adds an item to a slot. Returns a function that removes it. An id must be unique within its slot. */
    add(slot: UiSlot, item: UiItem): Unsubscribe;
    /** Takes an item out of a slot, whoever added it. Returns a function that puts it back where it was. */
    remove(slot: UiSlot, id: string): Unsubscribe;
    /** The items of a slot in display order: by group (in order of first appearance), then by `order`, then as added. */
    items(slot: UiSlot): readonly UiItem[];
    slotNames(): readonly UiSlot[];
    /** Calls back when the items of a slot change. */
    subscribe(slot: UiSlot, callback: () => void): Unsubscribe;
    private changed;
}
```

### `UiSlot`

Type. Import it from `@rathkit/rte-core`.

The name of a place an interface reads items from, such as the main toolbar.

```ts
export type UiSlot = string;
```

### `Unsubscribe`

Type. Import it from `@rathkit/rte-core`.

A function that stops what it was returned from: a listener, a subscription, an added item.

```ts
export type Unsubscribe = () => void;
```

### `WARNING_CODES`

Constant. Import it from `@rathkit/rte-core`.

Why a warning was made. The codes are stable: a host can switch on them.

```ts
export declare const WARNING_CODES: readonly ["plugin-failed", "plugin-rejected", "plugin-message", "key-conflict", "content-too-long", "content-unreadable", "copy-failed", "upload-failed", "image-needs-alt", "bad-option", "missing-label", "late-options", "listener-failed", "unsupported-browser", "large-document", "deprecated"];
```

### `Warning`

Interface. Import it from `@rathkit/rte-core`.

A problem the editor carried on from, reported to `onWarning`. Never thrown.

```ts
export interface Warning {
    readonly code: WarningCode;
    /** For a person: what happened and what was done about it. */
    readonly message: string;
    /** The plugin it concerns, when there is one. */
    readonly plugin?: string;
    /** The error that was caught, when one was. */
    readonly error?: unknown;
}
```

### `WarningCode`

Type. Import it from `@rathkit/rte-core`.

One of the codes in `WARNING_CODES`.

```ts
export type WarningCode = (typeof WARNING_CODES)[number];
```

### `alignAt`

Function. Import it from `@rathkit/rte-core`.

The alignment of the block where the selection starts. Undefined means the default.

```ts
export declare function alignAt(doc: Doc, sel: Selection): Align | undefined;
```

### `asChildren`

Function. Import it from `@rathkit/rte-core`.

Blocks as list item children: a table or definition list cannot sit in an item, so its text stays as paragraphs.

```ts
export declare function asChildren(blocks: readonly Block[]): ItemChild[];
```

### `blockContainers`

Function. Import it from `@rathkit/rte-core`.

The paths of every container of text in a block: the block itself, its list items, table cells and so on.

```ts
export declare function blockContainers(block: Block, prefix: readonly number[]): Path[];
```

### `blockKindAt`

Function. Import it from `@rathkit/rte-core`.

The kind of the block where the selection starts: "p", "h" with a level, "pre", or a list item, entry and so on.

```ts
export declare function blockKindAt(doc: Doc, sel: Selection): {
    type: string;
    level?: number;
} | undefined;
```

### `caret`

Constant. Import it from `@rathkit/rte-core`.

A selection that is a caret at a position.

```ts
export declare const caret: (pos: Pos) => Selection;
```

### `cellChain`

Function. Import it from `@rathkit/rte-core`.

The table cells around a container, outermost first, each as the path `[...table, row, cell]` (a table inside a cell of another table
gives two). Empty for a container that is in no table. Two containers are in the same cell when their chains are equal.

```ts
export declare function cellChain(doc: Doc, path: Path): Path[];
```

### `changeIndent`

Function. Import it from `@rathkit/rte-core`.

Moves every selected paragraph and heading in (or out, with a negative step) by whole steps, between none and the most.

```ts
export declare function changeIndent(doc: Doc, sel: Selection, step: number): EditResult;
```

### `checkImageSrc`

Constant. Import it from `@rathkit/rte-core`.

Checks an image address the same way the importer does: remote, or a raster image whose bytes match its type.

```ts
export declare const checkImageSrc: (src: string, maxDataLength?: number, sanitizeSvg?: ImportOptions["sanitizeSvg"], relative?: boolean) => string | undefined;
```

### `clampPos`

Function. Import it from `@rathkit/rte-core`.

Keeps a position valid: the container must exist and the offset must lie inside it.

```ts
export declare function clampPos(doc: Doc, pos: Pos): Pos;
```

### `comparePath`

Function. Import it from `@rathkit/rte-core`.

Reading order of two containers. Paths sort lexicographically in reading order: a list item comes before the items
nested under it, rows run left to right then top to bottom, and so on. Negative when `a` comes first.

```ts
export declare function comparePath(a: Path, b: Path): number;
```

### `comparePos`

Constant. Import it from `@rathkit/rte-core`.

Negative when `a` comes before `b` in reading order, positive when after, zero when equal.

```ts
export declare const comparePos: (_doc: Doc, a: Pos, b: Pos) => number;
```

### `containerPaths`

Function. Import it from `@rathkit/rte-core`.

Every container in the document, in reading order. Documents are never changed once made, so the answer is remembered
per document. The array is shared: do not change it.

```ts
export declare function containerPaths(doc: Doc): Path[];
```

### `contentPolicy`

Function. Import it from `@rathkit/rte-core`.

The policy for the options: the profile (`standard` when none is named), with each given choice laid over it. A choice that
cannot be used (an unknown profile, a limit that is not a whole number of at least 0, a list that is not strings) is left out, the
profile's value is used, and `complain` is told.

```ts
export declare function contentPolicy(options?: ContentOptions, complain?: (message: string) => void): ContentPolicy;
```

### `countDocument`

Function. Import it from `@rathkit/rte-core`.

The words and characters in the whole document. Containers (paragraphs, list items, cells) are counted as separate runs of text; a block is counted once, however many edits come after.

```ts
export declare function countDocument(doc: Doc): Counts;
```

### `countSelection`

Function. Import it from `@rathkit/rte-core`.

The words and characters in the selected text; zero for a caret.

```ts
export declare function countSelection(doc: Doc, sel: Selection): Counts;
```

### `countText`

Function. Import it from `@rathkit/rte-core`.

The words and characters in a piece of text.

```ts
export declare function countText(text: string): Counts;
```

### `createEngine`

Function. Import it from `@rathkit/rte-core`.

Makes an editor without a page, with the standard commands, keys and interface items. Lists, tables and the other optional parts are plugins.

```ts
export declare function createEngine(options?: EngineOptions): Engine;
```

Example:

```ts
import { createEngine, exportHtml, importHtml } from "@rathkit/rte-core";
import assert from "node:assert/strict";

const engine = createEngine({ doc: importHtml("<p>Hello</p>") });
engine.setSelection({ anchor: { path: [0], offset: 0 }, focus: { path: [0], offset: 5 } });
assert.equal(engine.commands.run("format.bold"), true);
assert.equal(exportHtml(engine.document), "<p><strong>Hello</strong></p>");
```

### `decodeBase64`

Function. Import it from `@rathkit/rte-core`.

Reads base64 text into bytes, or returns undefined when it is not valid base64.

```ts
export declare function decodeBase64(input: string): Uint8Array | undefined;
```

### `defaultPaste`

Function. Import it from `@rathkit/rte-core`.

Built-in handling: standard HTML if there is any, otherwise plain text.

```ts
export declare function defaultPaste(data: ClipboardData, importOptions?: ImportOptions): Block[];
```

### `deleteBackward`

Function. Import it from `@rathkit/rte-core`.

Deletes the selection, or the character before the caret; at the start of a block it joins the block with the one before, unless
a container behavior takes over.

```ts
export declare function deleteBackward(doc: Doc, sel: Selection, behaviors?: Behaviors): EditResult;
```

### `deleteForward`

Function. Import it from `@rathkit/rte-core`.

Deletes the selection, or the character after the caret; at the end of a block it joins the next block into it.

```ts
export declare function deleteForward(doc: Doc, sel: Selection): EditResult;
```

### `deleteSelection`

Function. Import it from `@rathkit/rte-core`.

Deletes the selected range and returns the document with a collapsed caret where it was.

```ts
export declare function deleteSelection(doc: Doc, sel: Selection): EditResult;
```

### `deleteToEdge`

Function. Import it from `@rathkit/rte-core`.

Deletes from the caret to the start or end of the block.

```ts
export declare function deleteToEdge(doc: Doc, sel: Selection, direction: "backward" | "forward"): EditResult;
```

### `deleteWord`

Function. Import it from `@rathkit/rte-core`.

Deletes back to the start of the previous word (or forward to the end of the next). At a block edge it joins blocks like Backspace.

```ts
export declare function deleteWord(doc: Doc, sel: Selection, direction: "backward" | "forward", behaviors?: Behaviors): EditResult;
```

### `detectPlatform`

Function. Import it from `@rathkit/rte-core`.

The platform this code is running on, for hosts that do not say. The platform string is trusted over the user agent, which
some browsers fill with another system's name (a Linux build of WebKit says "Macintosh").

```ts
export declare function detectPlatform(): Platform;
```

### `directionAt`

Function. Import it from `@rathkit/rte-core`.

The direction of the block where the selection starts. Undefined means it follows its surroundings.

```ts
export declare function directionAt(doc: Doc, sel: Selection): Direction | undefined;
```

### `emptyDoc`

Constant. Import it from `@rathkit/rte-core`.

A document with one empty paragraph.

```ts
export declare const emptyDoc: Doc;
```

### `encodeBase64`

Function. Import it from `@rathkit/rte-core`.

Writes bytes as base64 text.

```ts
export declare function encodeBase64(bytes: Uint8Array): string;
```

### `endAtBlockEnd`

Function. Import it from `@rathkit/rte-core`.

A selection of whole blocks that a browser made by running its end on to the start of the next block (a triple click in Chrome and
Safari does this) ends at the end of the last selected block instead, so what is typed or deleted never reaches into the next one.
Anything else is returned as it was.

```ts
export declare function endAtBlockEnd(doc: Doc, sel: Selection): Selection;
```

### `endOf`

Function. Import it from `@rathkit/rte-core`.

The position at the end of the document.

```ts
export declare function endOf(doc: Doc): Pos;
```

### `exportBlock`

Function. Import it from `@rathkit/rte-core`.

Writes one block as HTML.

```ts
export declare function exportBlock(block: Block): string;
```

### `exportHtml`

Function. Import it from `@rathkit/rte-core`.

Writes a document as HTML, with the blocks separated by `separator` (default a newline).

```ts
export declare function exportHtml(doc: Doc, separator?: string, options?: ExportOptions): string;
```

### `exportInline`

Function. Import it from `@rathkit/rte-core`.

Writes inline content as HTML.

```ts
export declare function exportInline(content: readonly Inline[]): string;
```

### `exportText`

Function. Import it from `@rathkit/rte-core`.

The whole document as plain text: a line to a block, table cells of a row apart by tabs.

```ts
export declare function exportText(doc: Doc): string;
```

### `extractFragment`

Function. Import it from `@rathkit/rte-core`.

The part of clipboard HTML between the fragment markers some platforms add. Not used by the built-in
handling, because spreadsheets put the markers inside the table, so cutting there loses the table itself.
Offered for handlers that know their source.

```ts
export declare function extractFragment(html: string): string;
```

### `extractSelection`

Function. Import it from `@rathkit/rte-core`.

The selected part of the document as blocks, with structure kept: a selection that covers part of a
list, a table or a quote comes back as that list, table or quote holding only the selected parts.

```ts
export declare function extractSelection(doc: Doc, sel: Selection): Block[];
```

### `fixup`

Function. Import it from `@rathkit/rte-core`.

Restores the invariants removals can break: no empty documents, table cells or quotes.

```ts
export declare function fixup(doc: Doc): Doc;
```

### `getBlock`

Function. Import it from `@rathkit/rte-core`.

The block at a path that ends at a block: `[b]`, `[b, n]` inside a quote, `[b, r, c, n]` inside a table cell.

```ts
export declare function getBlock(doc: Doc, path: Path): Block | undefined;
```

### `getContent`

Function. Import it from `@rathkit/rte-core`.

The inline content of the container at a path.

```ts
export declare function getContent(doc: Doc, path: Path): readonly Inline[];
```

### `hasContainer`

Function. Import it from `@rathkit/rte-core`.

True when the path leads to a container that exists. Cheap: it follows the path instead of listing every container.

```ts
export declare function hasContainer(doc: Doc, path: Path): boolean;
```

### `headerScope`

Constant. Import it from `@rathkit/rte-core`.

The scope of the header cells of a row: in a row of nothing but header cells they head columns (`col`); a header cell among data
cells heads its row (`row`). Written as `scope` in the HTML out and drawn in the editor, so assistive technology reads the same in both.

```ts
export declare const headerScope: (row: readonly TableCell[]) => "col" | "row";
```

### `imageSelection`

Constant. Import it from `@rathkit/rte-core`.

The selection that covers one image.

```ts
export declare const imageSelection: (path: Path, offset: number) => Selection;
```

### `importBlocks`

Function. Import it from `@rathkit/rte-core`.

Converts markup to blocks. Empty input gives no blocks.

```ts
export declare function importBlocks(html: string, options?: ImportOptions): Block[];
```

### `importHtml`

Function. Import it from `@rathkit/rte-core`.

Reads HTML into a document, dropping and rewriting what the content policy does not allow.

```ts
export declare function importHtml(html: string, options?: ImportOptions): Doc;
```

Example:

```ts
import { exportHtml, importHtml } from "@rathkit/rte-core";
import assert from "node:assert/strict";

// Script is dropped, and a `<b>` is written as `<strong>`.
const doc = importHtml("<p>Hello <b>world</b><script>alert(1)</script></p>");
assert.equal(exportHtml(doc), "<p>Hello <strong>world</strong></p>");
```

### `importText`

Function. Import it from `@rathkit/rte-core`.

Plain text: a blank line starts a paragraph, a single line break stays a line break, spaces are kept.

```ts
export declare function importText(value: string): Block[];
```

### `inBlockList`

Function. Import it from `@rathkit/rte-core`.

True when the container is a direct child of a list of blocks (so blocks can be inserted beside it).

```ts
export declare function inBlockList(doc: Doc, path: Path): boolean;
```

### `inCodeBlock`

Constant. Import it from `@rathkit/rte-core`.

Whether the block where the selection starts is a code block.

```ts
export declare const inCodeBlock: (doc: Doc, sel: Selection) => boolean;
```

### `inQuote`

Function. Import it from `@rathkit/rte-core`.

Whether the block where the selection starts sits directly in a quote.

```ts
export declare function inQuote(doc: Doc, sel: Selection): boolean;
```

### `indentAt`

Function. Import it from `@rathkit/rte-core`.

How far in the block where the selection starts is moved, in steps (0 for not at all).

```ts
export declare function indentAt(doc: Doc, sel: Selection): number;
```

### `inlineLength`

Constant. Import it from `@rathkit/rte-core`.

The length of inline content in characters; a line break and an image each count as one.

```ts
export declare const inlineLength: (content: readonly Inline[]) => number;
```

### `inlineText`

Function. Import it from `@rathkit/rte-core`.

The plain text of inline content. A line break counts as one newline and an image as one object character.

```ts
export declare function inlineText(content: readonly Inline[]): string;
```

### `insertBlocks`

Function. Import it from `@rathkit/rte-core`.

Inserts blocks at the caret, replacing the selection. A pasted paragraph that starts or ends the
insertion joins the text next to the caret. An empty target paragraph is replaced by the pasted blocks.

```ts
export declare function insertBlocks(doc: Doc, sel: Selection, blocks: readonly Block[], behaviors?: Behaviors): EditResult;
```

### `insertLineBreak`

Function. Import it from `@rathkit/rte-core`.

Inserts a line break at the caret, in place of a selection.

```ts
export declare function insertLineBreak(doc: Doc, sel: Selection): EditResult;
```

### `insertRule`

Function. Import it from `@rathkit/rte-core`.

Puts a horizontal rule after the block the caret is in (in place of an empty paragraph), with the caret in a paragraph after it.

```ts
export declare function insertRule(doc: Doc, sel: Selection): EditResult;
```

### `insertText`

Function. Import it from `@rathkit/rte-core`.

Types text at the caret, in place of a selection, with the marks given or the ones at the caret.

```ts
export declare function insertText(doc: Doc, sel: Selection, value: string, marks?: readonly Mark[]): EditResult;
```

Example:

```ts
import { caret, emptyDoc, exportHtml, insertText } from "@rathkit/rte-core";
import assert from "node:assert/strict";

const result = insertText(emptyDoc, caret({ path: [0], offset: 0 }), "Hi");
assert.equal(exportHtml(result.doc), "<p>Hi</p>");
assert.equal(result.selection.focus.offset, 2); // the caret is after the new text
```

### `isCollapsed`

Constant. Import it from `@rathkit/rte-core`.

Whether a selection is a caret.

```ts
export declare const isCollapsed: (sel: Selection) => boolean;
```

### `isNotes`

Constant. Import it from `@rathkit/rte-core`.

Whether a block is the document's list of footnotes.

```ts
export declare const isNotes: (block: Block | undefined) => block is List & {
    notes: true;
};
```

### `kindAt`

Function. Import it from `@rathkit/rte-core`.

The kind of block at a path, or undefined when the path leads nowhere. Items report "li".

```ts
export declare function kindAt(doc: Doc, path: Path): "p" | "h" | "pre" | "li" | "dt" | "dd" | undefined;
```

### `linkAt`

Constant. Import it from `@rathkit/rte-core`.

The address of the link at the selection: at the caret, or on the selected text if it is all one link.

```ts
export declare const linkAt: (doc: Doc, sel: Selection) => string | undefined;
```

### `linkMarkAt`

Function. Import it from `@rathkit/rte-core`.

The link at the selection: at the caret, or on the selected text if it is all one link.

```ts
export declare function linkMarkAt(doc: Doc, sel: Selection): LinkMark | undefined;
```

### `linkTextAt`

Function. Import it from `@rathkit/rte-core`.

The words a link at the selection shows: the whole link's text at a caret inside one, else the selected text. Undefined when the
selection crosses containers or holds something that is not text.

```ts
export declare function linkTextAt(doc: Doc, sel: Selection): string | undefined;
```

### `mapBlockList`

Function. Import it from `@rathkit/rte-core`.

Replaces the block that holds a container (a paragraph, heading or code block) in its parent list of blocks.

```ts
export declare function mapBlockList(doc: Doc, path: Path, fn: (blocks: readonly Block[], index: number) => readonly Block[]): Doc;
```

### `mapListOf`

Function. Import it from `@rathkit/rte-core`.

Applies `fn` to the list holding a list-item container, passing the item's index within it.
Returning undefined removes the list from where it sits.

```ts
export declare function mapListOf(doc: Doc, path: Path, fn: (list: List, index: number) => List | undefined): Doc;
```

### `marksAt`

Function. Import it from `@rathkit/rte-core`.

The marks new text typed at `offset` takes: those of the text before it, or after it at the very start.

```ts
export declare function marksAt(content: readonly Inline[], offset: number): readonly Mark[];
```

### `moveSelection`

Function. Import it from `@rathkit/rte-core`.

Moves (or, with `copy`, copies) the selected content to `target`. A target inside the selection, or at
either of its edges, changes nothing. The target is marked in the text so it survives the removal of the source.

```ts
export declare function moveSelection(doc: Doc, source: Selection, target: Pos, copy: boolean, behaviors?: Behaviors): EditResult;
```

### `normalizeInline`

Function. Import it from `@rathkit/rte-core`.

Merges neighbouring runs that carry the same marks and drops empty runs.

```ts
export declare function normalizeInline(content: readonly Inline[]): Inline[];
```

### `noteIds`

Constant. Import it from `@rathkit/rte-core`.

The ids of every reference in the document, in reading order.

```ts
export declare const noteIds: (doc: Doc) => string[];
```

### `ops`

Constant. Import it from `@rathkit/rte-core`.

The editing toolkit handed to plugins: reading and changing the document by position, importing and exporting, and the editing
operations, as plain functions.

```ts
export declare const ops: {
    readonly isNotes: typeof isNotes;
    readonly noteIds: typeof noteIds;
    readonly asChildren: typeof asChildren;
    readonly blockContainers: typeof blockContainers;
    readonly caret: typeof caret;
    readonly clampPos: typeof clampPos;
    readonly comparePath: typeof comparePath;
    readonly containerPaths: typeof containerPaths;
    readonly selectedContainers: typeof selectedContainers;
    readonly getContent: typeof getContent;
    readonly setContent: typeof setContent;
    readonly getBlock: typeof getBlock;
    readonly kindAt: typeof kindAt;
    readonly mapBlockList: typeof mapBlockList;
    readonly fixup: typeof fixup;
    readonly pathKey: typeof pathKey;
    readonly isCollapsed: typeof isCollapsed;
    readonly inlineLength: typeof inlineLength;
    readonly inlineText: typeof inlineText;
    readonly normalizeInline: typeof normalizeInline;
    readonly sliceInline: typeof sliceInline;
    readonly ANCHOR_ID: RegExp;
    readonly NOTE_ID: RegExp;
    readonly COLUMN_WIDTH: RegExp;
    readonly COLOR_VALUE: RegExp;
    readonly ROW_HEIGHT: RegExp;
    readonly imageSelection: typeof imageSelection;
    readonly selectedImage: typeof selectedImage;
    readonly parseStyle: typeof parseStyle;
    readonly checkImageSrc: typeof checkImageSrc;
    readonly escapeText: typeof escapeText;
    readonly escapeAttribute: typeof escapeAttribute;
    readonly insertText: typeof insertText;
    readonly insertBlocks: typeof insertBlocks;
    readonly insertLineBreak: typeof insertLineBreak;
    readonly splitBlock: typeof splitBlock;
    readonly deleteSelection: typeof deleteSelection;
    readonly deleteBackward: typeof deleteBackward;
    readonly deleteForward: typeof deleteForward;
    readonly moveSelection: typeof moveSelection;
    readonly extractSelection: typeof extractSelection;
    readonly selectedText: typeof selectedText;
    readonly toggleMark: typeof toggleMark;
    readonly setMark: typeof setMark;
    readonly removeMarks: typeof removeMarks;
    readonly rangeHasMark: typeof rangeHasMark;
    readonly setBlockType: typeof setBlockType;
    readonly setAlign: typeof setAlign;
    readonly setLink: typeof setLink;
    readonly toggleQuote: typeof toggleQuote;
    readonly toggleCodeBlock: typeof toggleCodeBlock;
    readonly insertRule: typeof insertRule;
    readonly importHtml: typeof importHtml;
    readonly importBlocks: typeof importBlocks;
    readonly importText: typeof importText;
    readonly exportHtml: typeof exportHtml;
    readonly exportBlock: typeof exportBlock;
    readonly exportInline: typeof exportInline;
};
```

### `parseStyle`

Function. Import it from `@rathkit/rte-core`.

Reads the text of a `style` attribute into a map of property to value.

```ts
export declare function parseStyle(style: string | undefined): Map<string, string>;
```

### `pasteBlocks`

Function. Import it from `@rathkit/rte-core`.

Turns what a paste carries into blocks: the first handler that returns blocks takes it, otherwise the HTML is read, otherwise the plain text.

```ts
export declare function pasteBlocks(data: ClipboardData, handlers?: readonly PasteHandler[], importOptions?: ImportOptions): readonly Block[];
```

Example:

```ts
import { exportHtml, pasteBlocks } from "@rathkit/rte-core";
import assert from "node:assert/strict";

const blocks = pasteBlocks({ html: "<p>One</p><p>Two</p>" });
assert.equal(exportHtml({ blocks }), "<p>One</p><p>Two</p>");
// A handler that returns blocks takes the paste.
const mine = pasteBlocks({ text: "x" }, [() => [{ type: "hr" }]]);
assert.deepEqual(mine, [{ type: "hr" }]);
```

### `pathKey`

Constant. Import it from `@rathkit/rte-core`.

A path as text, for use as a key.

```ts
export declare const pathKey: (path: Path) => string;
```

### `rangeHasMark`

Function. Import it from `@rathkit/rte-core`.

True when every character in the range already has the mark.

```ts
export declare function rangeHasMark(doc: Doc, sel: Selection, type: MarkType): boolean;
```

### `removeEntry`

Function. Import it from `@rathkit/rte-core`.

Removes one entry from a definition list. A list with no entries left goes too.

```ts
export declare function removeEntry(doc: Doc, entryPath: Path): Doc;
```

### `removeMarks`

Function. Import it from `@rathkit/rte-core`.

Takes every mark of the given types off the selected text.

```ts
export declare function removeMarks(doc: Doc, sel: Selection, types: readonly MarkType[]): EditResult;
```

### `rulePaths`

Function. Import it from `@rathkit/rte-core`.

Every horizontal rule, in reading order, with the number of containers before it. A rule between container n-1 and n has `before` n. The array is shared.

```ts
export declare function rulePaths(doc: Doc): RuleAt[];
```

### `safeUrl`

Function. Import it from `@rathkit/rte-core`.

Returns the address when its scheme is allowed, otherwise undefined. Obfuscation with spaces, tabs or entities does not help.

```ts
export declare function safeUrl(raw: string | undefined, schemes: ReadonlySet<string>): string | undefined;
```

### `sameCells`

Constant. Import it from `@rathkit/rte-core`.

Whether two lists of cell paths are the same cells in the same order.

```ts
export declare const sameCells: (a: readonly Path[], b: readonly Path[]) => boolean;
```

### `sameMarks`

Constant. Import it from `@rathkit/rte-core`.

The same marks, in any order (a run never holds two marks of one type).

```ts
export declare const sameMarks: (a: readonly Mark[], b: readonly Mark[]) => boolean;
```

### `satisfiesApi`

Function. Import it from `@rathkit/rte-core`.

Whether a version satisfies a range written as `N`, `N.x`, `>=N`, `<N` or a pair like `>=1 <3`.

```ts
export declare function satisfiesApi(range: string, version: number): boolean;
```

Example:

```ts
import { PLUGIN_API_VERSION, satisfiesApi } from "@rathkit/rte-core";
import assert from "node:assert/strict";

assert.equal(satisfiesApi(">=1 <2", PLUGIN_API_VERSION), true);
assert.equal(satisfiesApi("2", PLUGIN_API_VERSION), false);
```

### `selectedContainers`

Function. Import it from `@rathkit/rte-core`.

The containers from the start of a selection to its end, in reading order.

```ts
export declare function selectedContainers(doc: Doc, sel: Selection): Path[];
```

### `selectedImage`

Function. Import it from `@rathkit/rte-core`.

The image the selection covers, if it covers exactly one and nothing else.

```ts
export declare function selectedImage(doc: Doc, sel: Selection): SelectedImage | undefined;
```

### `selectedText`

Function. Import it from `@rathkit/rte-core`.

Plain text of a selection, for copy. Containers are separated by newlines, except that the cells of one table row are separated by
tabs, which is how a spreadsheet (and a paste into a table here) reads rows of cells.

```ts
export declare function selectedText(doc: Doc, sel: Selection): string;
```

### `setAlign`

Function. Import it from `@rathkit/rte-core`.

Aligns every selected paragraph and heading. `left` is the default and is stored as no alignment at all.

```ts
export declare function setAlign(doc: Doc, sel: Selection, align: Align): EditResult;
```

### `setBlockType`

Function. Import it from `@rathkit/rte-core`.

Makes every selected paragraph, heading or code block the given kind. When the first one already is that kind, every
selected block goes back to a paragraph, so the same command toggles. List items, entries and tables are left alone.
Marks inside a code block do not exist, so a code block turned into text has none.

```ts
export declare function setBlockType(doc: Doc, sel: Selection, kind: BlockKind): EditResult;
```

### `setContent`

Constant. Import it from `@rathkit/rte-core`.

The document with the inline content of the container at a path replaced.

```ts
export declare const setContent: (doc: Doc, path: Path, content: readonly Inline[]) => Doc;
```

### `setDirection`

Function. Import it from `@rathkit/rte-core`.

Sets which way every selected paragraph and heading reads; undefined puts it back to following its surroundings.

```ts
export declare function setDirection(doc: Doc, sel: Selection, dir: Direction | undefined): EditResult;
```

### `setLink`

Function. Import it from `@rathkit/rte-core`.

Sets a link on the selected text, or removes it when `link` is undefined. With a caret inside a link, the whole link is
edited. `link` is an address, checked against the default schemes (an address they refuse sets nothing), or a link mark
the caller has already checked. `text`, when given and different, replaces the words of the link (one container only); at a
caret outside a link, the link is inserted there with `text` (or its address) as its words.

```ts
export declare function setLink(doc: Doc, sel: Selection, link: string | LinkMark | undefined, newTab?: boolean, text?: string): EditResult;
```

### `setMark`

Function. Import it from `@rathkit/rte-core`.

Puts a mark on the selected text, replacing any mark of the same type (a color, say).

```ts
export declare function setMark(doc: Doc, sel: Selection, mark: Mark): EditResult;
```

### `sliceInline`

Function. Import it from `@rathkit/rte-core`.

Characters `from` up to (not including) `to` of the content, keeping marks.

```ts
export declare function sliceInline(content: readonly Inline[], from: number, to?: number): Inline[];
```

### `splitBlock`

Function. Import it from `@rathkit/rte-core`.

Enter. Without a plugin that owns the container, Enter in a list item or definition entry inserts a line break: the structure
is left alone.

```ts
export declare function splitBlock(doc: Doc, sel: Selection, behaviors?: Behaviors): EditResult;
```

### `startOf`

Function. Import it from `@rathkit/rte-core`.

The first position in the document.

```ts
export declare function startOf(doc: Doc): Pos;
```

### `text`

Constant. Import it from `@rathkit/rte-core`.

A run of text with the marks given, none by default.

```ts
export declare const text: (value: string, marks?: readonly Mark[]) => TextRun;
```

### `textLength`

Function. Import it from `@rathkit/rte-core`.

How much text the document holds, counting every character (spaces and line breaks too) and an image as one. Used for length limits.

```ts
export declare function textLength(doc: Doc): number;
```

### `toggleCodeBlock`

Function. Import it from `@rathkit/rte-core`.

Makes the selected paragraphs and headings code blocks, or, when the first one already is a code block, turns the selected code blocks
back into paragraphs. Marks and alignment do not exist in code, so they are dropped on the way in.

```ts
export declare function toggleCodeBlock(doc: Doc, sel: Selection): EditResult;
```

### `toggleMark`

Function. Import it from `@rathkit/rte-core`.

Puts a mark on the selected text, or takes it off when all of it already has it; at a caret it sets the mark for the text typed next.

```ts
export declare function toggleMark(doc: Doc, sel: Selection, mark: Mark): EditResult;
```

Example:

```ts
import { exportHtml, importHtml, toggleMark } from "@rathkit/rte-core";
import assert from "node:assert/strict";

const selection = { anchor: { path: [0], offset: 0 }, focus: { path: [0], offset: 3 } };
const bold = toggleMark(importHtml("<p>abc</p>"), selection, { type: "bold" });
assert.equal(exportHtml(bold.doc), "<p><strong>abc</strong></p>");
assert.equal(exportHtml(toggleMark(bold.doc, selection, { type: "bold" }).doc), "<p>abc</p>"); // again: off
```

### `toggleQuote`

Function. Import it from `@rathkit/rte-core`.

Puts the selected blocks (paragraphs, headings, code blocks and lists, side by side) inside a quote, or, when they are in one, takes
them out of it (what is left of the quote on either side stays a quote).

```ts
export declare function toggleQuote(doc: Doc, sel: Selection): EditResult;
```

### `transposeChars`

Function. Import it from `@rathkit/rte-core`.

Swaps the two characters either side of the caret (at the end of the text, the last two), the way a transpose key does. The characters
keep their own formatting. Nothing happens beside a line break or an image, or with fewer than two characters.

```ts
export declare function transposeChars(doc: Doc, sel: Selection): EditResult;
```

## `@rathkit/rte-core/dom`

### `CONTENT_MESSAGES`

Constant. Import it from `@rathkit/rte-core/dom`.

The words the writing area says to assistive technology, by stable id, in English: the name of a footnote list, of a task's checkbox,
and of a footnote reference (`{n}` is its number). Give others in the editor's `messages` option.

```ts
export declare const CONTENT_MESSAGES: {
    readonly "content.notes": "Notes";
    readonly "content.done": "Done";
    readonly "content.footnote": "Footnote {n}";
    readonly "content.embed": "Embedded content from {host}: {title}";
    readonly "content.load": "Load";
};
```

### `Editor`

Class. Import it from `@rathkit/rte-core/dom`.

The editor on a page: it draws a document in an element, handles the keyboard, mouse, clipboard and composition, and reports
what changes. The state, commands and plugins are in `engine`, which has no page of its own.

```ts
export declare class Editor {
    readonly element: HTMLElement;
    /** The editor's state, commands, keys and plugins. It has no DOM, so everything it does can be driven without a page. */
    readonly engine: Engine;
    private composing;
    /** When the last deleting input event came (see `onBeforeInput`). */
    private deletedAt;
    private reading;
    private userReadOnly;
    private isDisabled;
    private ownTabindex;
    private savedTabindex;
    private readonly loadRemoteImages;
    private readonly messages;
    private readonly unhandled;
    private dragSource;
    /** A drag from here was dropped where nothing took it, so a move asked for afterwards must not delete the source. */
    private droppedNowhere;
    private readonly renderCache;
    /** Notices changes to the page that the editor did not make, so the block they touched is drawn again from the model. */
    private readonly observer;
    private readonly cleanups;
    private readonly changeListeners;
    /** Set while `setHtml` replaces the document, so replacing it is not reported as an edit. */
    private replacing;
    /** Lets each `change` listener forget what it last reported, after the document was replaced. */
    private readonly resyncs;
    private readonly viewHost;
    private readonly highlights;
    constructor(options: EditorOptions);
    get doc(): Doc;
    get selection(): Selection;
    /** Words and characters in the document and in the selection. */
    counts(): ReturnType<Engine["counts"]>;
    /** The part of the page between two positions in the document, for drawing over it (a highlight) or scrolling to it. Null if it is not drawn. */
    rangeFor(from: Pos, to: Pos): Range | null;
    get canUndo(): boolean;
    get canRedo(): boolean;
    /** Whether edits are refused: read-only, or disabled. */
    get readOnly(): boolean;
    /** Whether the editor is disabled: read-only and out of the tab order. */
    get disabled(): boolean;
    /** Named commands and their state: `editor.commands.run("format.bold")`, `editor.commands.state("format.bold")`. */
    get commands(): Engine["commands"];
    /** Interface items (toolbar buttons and the like) that the editor and its plugins offer. */
    get ui(): Engine["ui"];
    /** Key chords and the commands they run. */
    get keymap(): Engine["keymap"];
    /** The current immutable state. */
    get snapshot(): Engine["snapshot"];
    subscribe: Engine["subscribe"];
    select: Engine["select"];
    /** Adds a plugin. Returns a function that removes it. */
    /** Adds a plugin, with its page-facing part if it has one. Returns what takes both away again. */
    use: Engine["use"];
    /** What takes each added plugin away again, so `destroy` can take away every one that is still in (a plugin's page part holds listeners on the window). */
    private readonly installed;
    /** The document as HTML. `separator` goes between blocks (a newline makes it readable). */
    getHtml(separator?: string): string;
    /** Addresses of remote images in the document, so the host can decide whether to show them. */
    remoteImages(): string[];
    /** Sets the hint shown while the document is empty ("" for none). */
    setPlaceholder(text: string): void;
    /** Replaces the whole document and empties the history. Reported to nobody as a `change`, like setting the value of a text field. */
    setHtml(html: string): void;
    /** Listens for `change`, `focus`, `blur` or `selection` (see `EditorEvents`). Returns a function that stops listening. */
    on<K extends keyof EditorEvents>(event: K, listener: EditorEvents[K]): () => void;
    /** Read-only on or off. While the editor is disabled it stays read-only whatever this says. */
    setReadOnly(value: boolean): void;
    /** Disabled on or off. Disabled is read-only, not focusable and out of the tab order. */
    setDisabled(value: boolean): void;
    /**
     * The page attributes that say what the editor allows: editable, read-only (focusable, `aria-readonly`) or disabled (not
     * focusable, `aria-disabled`). Only the attributes this sets are touched; a `tabindex` the page gave is its own.
     */
    private applyAccess;
    /** Calls back after the document or selection changed, once per turn. Same as `subscribe`, kept for older callers. */
    onChange(listener: Listener): () => void;
    destroy(): void;
    /** Puts the keyboard focus in the editor and the caret or selection back where the editor has it. */
    focus(): void;
    /** Sets the selection from two DOM points (used by hosts and tests). */
    selectDom(anchorNode: Node, anchorOffset: number, focusNode: Node, focusOffset: number): void;
    selectAll(): void;
    /** The page's selection as the points it names (nodes and offsets), to tell whether it has moved. */
    private pageSelection;
    private shownAt;
    /** Set while a select all of a very long document is shown as a highlight and not yet written to the page. */
    private shown;
    /** The page's selection is going to be used (a key that moves it, an action that reads it): write the one the editor holds. */
    private flushShown;
    /** The highlight is over: the selection changed, or the page's own selection took over. */
    private dropShown;
    toggle(mark: MarkType): void;
    undo(): void;
    redo(): void;
    /** Pastes raw clipboard data through the same pipeline a paste event uses. */
    paste(data: ClipboardData): void;
    /**
     * Inserts blocks after the plugins that change pasted blocks have had their say (the image policy, say). If none of them
     * takes time, this is synchronous; if one does (an upload), the paste waits for it.
     */
    private insertSettled;
    private listen;
    /** Whether the document is past the size the editor is held to, so the warning is made once each time it grows past it. */
    private tooLong;
    private draw;
    private setSelection;
    /**
     * Brings the editor's selection up to date from the page. Only while the editor has the focus: when focus is somewhere else (a dialog,
     * a toolbar button) the page's selection is not the editor's business, and the editor keeps the selection it had.
     */
    /** Set while a selection is read when some point had to be moved to a text position. */
    private fellBack;
    /** The selection the editor holds while the page shows only a caret at its end (see `holdSelection`). */
    private held;
    private readSelection;
    /**
     * A point on the page as a position in the document. Some browsers report a selection that spans whole blocks (select all, in Firefox)
     * as points on the editing surface itself, between its blocks, and one that spans table cells (a drag from cell to cell, in Firefox)
     * as points on a table row: those become the start of the block or cell after, or the end of the last one before the end of the node.
     */
    private posOf;
    private writeSelection;
    /** Runs one edit as a history step. Edits of one kind in a row (typing, deleting) share a step. */
    private apply;
    /** After an input method finishes, take the text it produced, and where it left the caret, from the DOM. */
    private reconcileFromDom;
    private onBeforeInput;
    /**
     * Deletes to the start or end of the line the caret is on as the page lays it out (or both, for the whole line). The page knows where
     * a line wraps; the browser's own selection movement is asked to move to the line boundary, and the result is read back as positions.
     * A selection is deleted as it is.
     */
    private deleteVisualLine;
    private onPaste;
    /** What copy, cut and drag write: the model's own HTML and text, then whatever formats plugins add. */
    private copyFormats;
    /** Copy and cut write the model's own HTML and text, not the page's markup. */
    private onCopy;
    private onDragStart;
    private onDragOver;
    private onDrop;
    /** The document position under a screen point, using whichever caret-from-point call the browser has. */
    private positionAt;
    /** Pasted and dropped files go to the plugins that handle files (the image policy, say). Without one they are ignored. */
    private pasteFiles;
    /** Keys go through the key map: a chord bound to a command runs it, and the event is stopped if the command changed something. */
    private onKeyDown;
    /**
     * Backspace at the very start of the document, and Delete at the very end, change something here (a code block or heading becomes a
     * paragraph, a rule goes) but there is nothing for the browser to delete, so WebKit sends no input event for them. They are handled
     * from the key instead.
     */
    private keyAtDocumentEdge;
}
```

### `EditorEvents`

Interface. Import it from `@rathkit/rte-core/dom`.

What an editor reports, by name (`editor.on(name, listener)`). Every package that wraps the editor reports the same five things
with the same timing; see docs/EVENTS.md.
- `change`: the document's HTML, after an edit that altered it. Not for `setHtml`, and not for a selection that moved.
- `focus` and `blur`: the editor's own focus moved in or out.
- `selection`: the selection moved or changed.

```ts
export interface EditorEvents {
    /** Called with the document's HTML after an edit that altered it. Not for `setHtml`, and not for a selection that only moved. */
    change: (html: string) => void;
    /** Called when the editor's own surface gains the keyboard focus. */
    focus: (editor: Editor) => void;
    /** Called when the editor's own surface loses the keyboard focus. Focus moving to the toolbar counts. */
    blur: (editor: Editor) => void;
    /** Called when the caret or selection moved or changed; typing moves it too. */
    selection: (selection: Selection) => void;
}
```

### `EditorOptions`

Interface. Import it from `@rathkit/rte-core/dom`.

What the browser editor takes: the element to draw in, the starting HTML, whether it is read-only or disabled, the plugins, the
content policy, a placeholder, a length limit and the callbacks.

```ts
export interface EditorOptions {
    /** The element the editor is drawn in. */
    readonly element: HTMLElement;
    /** The starting document as HTML. It is read like anything pasted or loaded, under the content policy. */
    readonly html?: string;
    /** Functions that see a paste before the editor reads it: the first to return blocks takes the paste. */
    readonly pasteHandlers?: readonly PasteHandler[];
    /** No edits; the page can still be focused, selected and copied from. Default false. */
    readonly readOnly?: boolean;
    /** Read-only, and also out of the tab order and not focusable: for a field that does not apply now. Default false. */
    readonly disabled?: boolean;
    /** Draw remote (`http`, `https`) images. Off by default, so pasting never makes the browser fetch anything. */
    readonly loadRemoteImages?: boolean;
    /** Called with the `inputType` of input the editor does not handle. That input is blocked, not applied. */
    readonly onUnhandledInput?: (inputType: string) => void;
    /** Plugins to add: lists, for one (`@rathkit/rte-core/lists`). With none, the editor has only what is built in. */
    readonly plugins?: readonly Plugin[];
    /**
     * A hint shown while the document is empty. The editor marks itself `data-rte-empty` when empty, says the hint to assistive
     * technology (`aria-placeholder`) and puts it in the custom property `--rte-placeholder`; the styled interface draws it.
     */
    readonly placeholder?: string;
    /** The most text the document may hold, in characters. Typing and pasting past it are refused (see `onMaxLength`). */
    readonly maxLength?: number;
    /** Told about problems the editor carried on from (a plugin that threw, content that was refused): see docs/ERRORS.md. Default: the console. */
    readonly onWarning?: (warning: Warning) => void;
    /** What is kept and dropped when HTML is read: a profile and single choices on top of it. See docs/CONTENT-POLICY.md. */
    readonly content?: ContentOptions;
    /** Called when an edit is refused for being past `maxLength`, with the limit and what the length would have been. */
    readonly onMaxLength?: (info: {
        readonly limit: number;
        readonly wouldBe: number;
    }) => void;
    /** Whether the browser checks spelling here. Default: the browser's own setting for the page. */
    readonly spellcheck?: boolean;
    /** Put the caret in the editor when it is made. */
    readonly autofocus?: boolean;
    /**
     * The words the writing area says to assistive technology, by the ids in `CONTENT_MESSAGES` (`content.notes`, `content.done`,
     * `content.footnote`); the others are said in English. Other keys are not read, so a message pack's `messages` can be given as it is.
     * Read when the editor is made.
     */
    readonly messages?: Readonly<Record<string, unknown>>;
}
```

### `domFromPos`

Function. Import it from `@rathkit/rte-core/dom`.

The place in the page, a node and an offset, for a position in the document, or null when the position is not drawn.

```ts
export declare function domFromPos(root: HTMLElement, pos: Pos): {
    node: Node;
    offset: number;
} | null;
```

### `missingFeatures`

Function. Import it from `@rathkit/rte-core/dom`.

The platform features the editor needs that this browser does not have, by name; empty when it has them all. Call it before making an
editor to choose something else (a plain `<textarea>`, a message) in a browser below the support window. The editor makes this check
itself and reports `unsupported-browser` to `onWarning` when something is missing, but it still starts, and nothing is promised about how
it then behaves. In Node, with no DOM, it lists the browser features. See docs/SUPPORT.md, "Support window".

```ts
export declare function missingFeatures(scope?: Scope): string[];
```

### `posFromDom`

Function. Import it from `@rathkit/rte-core/dom`.

The position in the document for a place in the page, a node and an offset, or null when the place is not in a text container.

```ts
export declare function posFromDom(root: HTMLElement, node: Node, offset: number): Pos | null;
```

### `renderDoc`

Function. Import it from `@rathkit/rte-core/dom`.

Draws the document into `root`. Blocks that are the same objects as last time, and are untouched, are kept as
they are; only changed, new or disturbed blocks are drawn. Edits keep untouched blocks as the same objects, so
the cost of an edit is the blocks it changed, wherever they sit and however many blocks follow them: the blocks
that are the same objects at the start and at the end of the list are passed over without a look, and only the
stretch between is drawn and put in place.

```ts
export declare function renderDoc(doc: Doc, root: HTMLElement, options?: RenderOptions, cache?: RenderCache): void;
```

## `@rathkit/rte-core/lists`

### `LIST_STYLES`

Constant. Import it from `@rathkit/rte-core/lists`.

The marker styles the list controls offer: CSS `list-style-type` keywords, for numbered lists and for bulleted ones.

```ts
export declare const LIST_STYLES: Readonly<Record<"ul" | "ol", readonly string[]>>;
```

### `ListOptions`

Interface. Import it from `@rathkit/rte-core/lists`.

How one list is made: its `list-style-type` keyword and, for a numbered list, its first number.

```ts
export interface ListOptions {
    /** A `list-style-type` keyword such as `lower-alpha`. Applying the same list type with a different style changes the style. */
    readonly style?: string;
    /** The first number of an ordered list. */
    readonly start?: number;
}
```

### `ListsOptions`

Interface. Import it from `@rathkit/rte-core/lists`.

How the lists plugin behaves: the deepest nesting, whether Tab moves items in and out, and whether typed shortcuts start a list.

```ts
export interface ListsOptions {
    /** Deepest allowed nesting of lists. Default: no limit. */
    readonly maxDepth?: number;
    /** Tab and Shift+Tab move items in and out. Off: the browser keeps Tab for moving focus. Default on. */
    readonly indentOnTab?: boolean;
    /** Typing `* `, `- ` or `1. ` at the start of a paragraph starts a list. Default on. */
    readonly shortcuts?: boolean;
}
```

### `backspaceAtEntryStart`

Function. Import it from `@rathkit/rte-core/lists`.

Backspace at the start of the first entry makes it a paragraph before the rest. Any other entry joins the one before it as usual.

```ts
export declare function backspaceAtEntryStart(doc: Doc, pos: Pos): EditResult | undefined;
```

### `inDefinitionList`

Constant. Import it from `@rathkit/rte-core/lists`.

Whether the container at a path is a term or detail of a definition list.

```ts
export declare const inDefinitionList: (doc: Doc, path: Path) => boolean;
```

### `inList`

Function. Import it from `@rathkit/rte-core/lists`.

True when the caret is in a list item (of the given type, if one is given).

```ts
export declare function inList(doc: Doc, path: Path, type?: "ul" | "ol"): boolean;
```

### `indentItems`

Function. Import it from `@rathkit/rte-core/lists`.

Moves the selected items one level deeper, under the item before them. An item with nothing before it gets an empty
placeholder item to nest under. An item keeps its own children, which move one level deeper with it.
`maxDepth` stops the move once an item already sits that many lists deep.

```ts
export declare function indentItems(doc: Doc, sel: Selection, maxDepth?: number): EditResult;
```

### `listDepth`

Function. Import it from `@rathkit/rte-core/lists`.

How many lists an item sits inside.

```ts
export declare function listDepth(doc: Doc, itemPath: Path): number;
```

### `listShortcut`

Function. Import it from `@rathkit/rte-core/lists`.

`* ` or `- ` at the start of a paragraph becomes a bulleted item; `1. ` becomes a numbered one. Only a paragraph that holds
nothing but the marker is converted, with the caret after it. The space that triggered it is not inserted. Returns
undefined when the typed space is not a list shortcut.

```ts
export declare function listShortcut(doc: Doc, sel: Selection): EditResult | undefined;
```

### `listStyleAt`

Function. Import it from `@rathkit/rte-core/lists`.

The list the selection starts in: its type, its marker style (absent: the default for its depth) and where it starts counting.

```ts
export declare function listStyleAt(doc: Doc, sel: Selection): {
    type: "ul" | "ol";
    style?: string;
    start?: number;
} | undefined;
```

### `lists`

Function. Import it from `@rathkit/rte-core/lists`.

The lists plugin: bulleted, numbered and definition lists, with the commands, Tab, Enter and Backspace in items, and the typed
shortcuts. It is in the standard editor.

```ts
export declare function lists(options?: ListsOptions): Plugin;
```

Example:

```ts
import { createEngine, exportHtml, importHtml } from "@rathkit/rte-core";
import { lists } from "@rathkit/rte-core/lists";
import assert from "node:assert/strict";

const engine = createEngine({ doc: importHtml("<p>one</p><p>two</p>") });
engine.use(lists());
engine.setSelection({ anchor: { path: [0], offset: 0 }, focus: { path: [1], offset: 3 } });
assert.equal(engine.commands.run("list.bulleted"), true);
assert.equal(exportHtml(engine.document), "<ul><li>one</li><li>two</li></ul>");
```

### `outdentItems`

Function. Import it from `@rathkit/rte-core/lists`.

Moves the selected items one level out, to just after the item that held them. Items that followed a moved item in its
list go with it as its children, so they keep their depth. From the outermost list the item leaves the list.

```ts
export declare function outdentItems(doc: Doc, sel: Selection): EditResult;
```

### `setEntryKind`

Function. Import it from `@rathkit/rte-core/lists`.

Tab on a term makes it a detail of the entry before; Shift+Tab on a detail makes it a term again.

```ts
export declare function setEntryKind(doc: Doc, sel: Selection, kind: "term" | "detail"): EditResult;
```

### `setListStyle`

Function. Import it from `@rathkit/rte-core/lists`.

Sets the marker style and, for a numbered list, the number it starts at, of the list the selection starts in (only that list: lists
inside it and around it keep theirs). `style` is one of `LIST_STYLES` for that kind of list, or null for the default; `start` is a
whole number from 0 to 99999, or null for 1. Anything else changes nothing.

```ts
export declare function setListStyle(doc: Doc, sel: Selection, change: {
    readonly style?: string | null;
    readonly start?: number | string | null;
}): EditResult;
```

### `splitEntry`

Function. Import it from `@rathkit/rte-core/lists`.

Enter in an entry. At the end of a term the next entry is its detail, and at the end of a detail the next is a term; in
the middle both halves keep the kind. Enter on an empty entry leaves the list.

```ts
export declare function splitEntry(doc: Doc, pos: Pos): EditResult;
```

### `takeOutOfDefinitionList`

Function. Import it from `@rathkit/rte-core/lists`.

Turns one entry into a paragraph, splitting the list around it.

```ts
export declare function takeOutOfDefinitionList(doc: Doc, entryPath: Path): Doc;
```

### `takeOutOfList`

Function. Import it from `@rathkit/rte-core/lists`.

Turns one list item into a paragraph at the level of the outermost list, splitting the list around it. By default what was
nested under the item keeps its depth. With `liftChildren` it comes out with the item, one level shallower, each nested
list keeping its own type, so repeated outdenting brings every line to the left edge.

```ts
export declare function takeOutOfList(doc: Doc, itemPath: Path, liftChildren?: boolean): Doc;
```

### `toggleDefinitionList`

Function. Import it from `@rathkit/rte-core/lists`.

Makes every selected block a term, or takes the selected entries out when the selection starts in a definition list.
Items in ordinary lists leave their lists first. No details are created: that is for the person to write.

```ts
export declare function toggleDefinitionList(doc: Doc, sel: Selection): EditResult;
```

### `toggleList`

Function. Import it from `@rathkit/rte-core/lists`.

Makes the selected blocks list items of the given type, or takes them out of their list. The block where the selection
starts decides: already in a list of that type, everything selected leaves its lists; otherwise everything selected becomes
an item. Paragraphs next to a list of the same type join it; a list of the other type that the selection touches changes type.

```ts
export declare function toggleList(doc: Doc, sel: Selection, type: "ul" | "ol", options?: ListOptions): EditResult;
```

## `@rathkit/rte-core/tables`

### `BORDER_PRESETS`

Constant. Import it from `@rathkit/rte-core/tables`.

The line presets people choose from. The color follows the text color, so it reads on any theme. `default` says nothing (a stylesheet
decides, and draws its grid); `none` says there is no line, whatever a stylesheet says.

```ts
export declare const BORDER_PRESETS: Readonly<Record<string, CellBorder | null | undefined>>;
```

### `InsertTableOptions`

Interface. Import it from `@rathkit/rte-core/tables`.

What `table.insert` takes: the number of rows and columns, and whether the first row is a header.

```ts
export interface InsertTableOptions {
    readonly rows?: number;
    readonly cols?: number;
    /** Make the first row header cells. Default: no. */
    readonly header?: boolean;
}
```

### `TableProperties`

Interface. Import it from `@rathkit/rte-core/tables`.

What the table properties dialog shows and sets.

```ts
export interface TableProperties {
    /** Plain text; empty for none. It is the table's name to assistive technology. */
    readonly caption?: string;
    /** `600`, `600px` or `100%`; empty for as wide as the content needs. */
    readonly width?: string;
    /** `""` (at the start), `center` or `right`. */
    readonly align?: string;
    readonly headerRow?: boolean;
    readonly headerColumn?: boolean;
}
```

### `TablesOptions`

Interface. Import it from `@rathkit/rte-core/tables`.

How the tables plugin behaves: today, whether Tab and Shift+Tab move between cells.

```ts
export interface TablesOptions {
    /** Tab and Shift+Tab move between cells. Off: the browser keeps Tab for moving focus. Default on. */
    readonly tabBetweenCells?: boolean;
}
```

### `borderPreset`

Function. Import it from `@rathkit/rte-core/tables`.

Which preset a cell's lines are: `default`, `none`, `thin` and so on, or "" when the sides differ or the line is none of them.

```ts
export declare function borderPreset(cell: TableCell): string;
```

### `canMerge`

Function. Import it from `@rathkit/rte-core/tables`.

Whether the selection covers more than one cell, so the cells could be merged.

```ts
export declare function canMerge(doc: Doc, sel: Selection): boolean;
```

### `canSplit`

Function. Import it from `@rathkit/rte-core/tables`.

Whether the cell at the caret spans more than one row or column, so it could be split.

```ts
export declare function canSplit(doc: Doc, path: Path): boolean;
```

### `cellAlign`

Function. Import it from `@rathkit/rte-core/tables`.

The alignment of the first selected cell's first paragraph: `left` when it says none.

```ts
export declare function cellAlign(doc: Doc, sel: Selection): string;
```

### `cellBackground`

Constant. Import it from `@rathkit/rte-core/tables`.

The background color of the first selected cell, or an empty string for none.

```ts
export declare const cellBackground: (doc: Doc, sel: Selection) => string;
```

### `cellBorderPreset`

Constant. Import it from `@rathkit/rte-core/tables`.

The name of the border preset the first selected cell matches, or an empty string when it matches none.

```ts
export declare const cellBorderPreset: (doc: Doc, sel: Selection) => string;
```

### `cellVerticalAlign`

Constant. Import it from `@rathkit/rte-core/tables`.

The vertical alignment of the first selected cell, or "" when it says none.

```ts
export declare const cellVerticalAlign: (doc: Doc, sel: Selection) => string;
```

### `columnWidth`

Function. Import it from `@rathkit/rte-core/tables`.

The width of the column the caret's cell starts in, as a CSS length, or "" when it is automatic.

```ts
export declare function columnWidth(doc: Doc, path: Path): string;
```

### `deleteColumn`

Function. Import it from `@rathkit/rte-core/tables`.

Deletes the columns the selection touches, or the table when it was its last column.

```ts
export declare function deleteColumn(doc: Doc, sel: Selection): EditResult;
```

### `deleteRow`

Function. Import it from `@rathkit/rte-core/tables`.

Deletes the rows the selection touches, or the table when it was its last row.

```ts
export declare function deleteRow(doc: Doc, sel: Selection): EditResult;
```

### `deleteTable`

Function. Import it from `@rathkit/rte-core/tables`.

Deletes the table the selection is in.

```ts
export declare function deleteTable(doc: Doc, sel: Selection): EditResult;
```

### `equalizeWidths`

Function. Import it from `@rathkit/rte-core/tables`.

Gives every column the same share of the table's width, as a percentage.

```ts
export declare function equalizeWidths(doc: Doc, sel: Selection): EditResult;
```

### `hasHeaderColumn`

Function. Import it from `@rathkit/rte-core/tables`.

Whether every cell that starts in the first column is a header cell.

```ts
export declare function hasHeaderColumn(doc: Doc, path: Path): boolean;
```

### `hasHeaderRow`

Function. Import it from `@rathkit/rte-core/tables`.

Whether the first row is made of header cells.

```ts
export declare function hasHeaderRow(doc: Doc, path: Path): boolean;
```

### `inTable`

Constant. Import it from `@rathkit/rte-core/tables`.

Whether the container at a path is inside a table cell.

```ts
export declare const inTable: (doc: Doc, path: Path) => boolean;
```

### `insertColumn`

Function. Import it from `@rathkit/rte-core/tables`.

Adds a column before or after the one the selection is in.

```ts
export declare function insertColumn(doc: Doc, sel: Selection, where: "before" | "after"): EditResult;
```

### `insertRow`

Function. Import it from `@rathkit/rte-core/tables`.

Adds a row before or after the one the selection is in.

```ts
export declare function insertRow(doc: Doc, sel: Selection, where: "before" | "after"): EditResult;
```

### `insertTable`

Function. Import it from `@rathkit/rte-core/tables`.

Puts a table in place of an empty paragraph, or after the block the caret is in, with the caret in its first cell.

```ts
export declare function insertTable(doc: Doc, sel: Selection, options?: InsertTableOptions): EditResult;
```

### `makeTable`

Function. Import it from `@rathkit/rte-core/tables`.

A table of blank cells.

```ts
export declare function makeTable(rows: number, cols: number, header?: boolean): Table;
```

### `mergeCells`

Function. Import it from `@rathkit/rte-core/tables`.

Joins the cells the selection runs across (the whole rectangle of them) into one that spans them, keeping their content in reading order.

```ts
export declare function mergeCells(doc: Doc, sel: Selection): EditResult;
```

### `moveToCell`

Function. Import it from `@rathkit/rte-core/tables`.

The caret moves to the start of the next (or previous) cell. Past the last cell a new row is added; before the first, nothing happens.

```ts
export declare function moveToCell(doc: Doc, sel: Selection, direction: "next" | "previous"): EditResult | undefined;
```

### `rowHeight`

Function. Import it from `@rathkit/rte-core/tables`.

The height asked for the row the caret's cell starts in, or "" for automatic.

```ts
export declare function rowHeight(doc: Doc, path: Path): string;
```

### `setCellAlign`

Function. Import it from `@rathkit/rte-core/tables`.

Aligns the paragraphs and headings of the selected cells: `left` (or empty) for the default, `center`, `right` or `justify`.

```ts
export declare function setCellAlign(doc: Doc, sel: Selection, align: string | undefined): EditResult;
```

### `setCellBackground`

Function. Import it from `@rathkit/rte-core/tables`.

Puts a color behind the selected cells, or takes it away (an empty color). A value that is not a color changes nothing.

```ts
export declare function setCellBackground(doc: Doc, sel: Selection, color: string | null | undefined): EditResult;
```

### `setCellBorder`

Function. Import it from `@rathkit/rte-core/tables`.

Draws a line on the selected cells: a preset name (`default`, `none`, `thin`, `thick`, `dashed`, `dotted`) or `{ style, width, color }`
(or `{ line: <preset> }`), on all four sides of each cell, or, with `sides`, on those sides of the selection as a whole: the top
of the cells along its top edge, and so on, as a table editor draws the outline of a selected block.

```ts
export declare function setCellBorder(doc: Doc, sel: Selection, choice: unknown, sides?: readonly Side[]): EditResult;
```

### `setCellVerticalAlign`

Function. Import it from `@rathkit/rte-core/tables`.

Where the content of the selected cells sits from top to bottom: `top`, `middle`, `bottom`, or empty for the stylesheet's choice.

```ts
export declare function setCellVerticalAlign(doc: Doc, sel: Selection, valign: string | undefined): EditResult;
```

### `setColumnWidth`

Function. Import it from `@rathkit/rte-core/tables`.

Sets the width of the column the caret's cell starts in: a number with `px` or `%` (a bare number is pixels), or nothing for automatic.
Anything else changes nothing.

```ts
export declare function setColumnWidth(doc: Doc, sel: Selection, width: string | null | undefined, cell?: Path, edge?: boolean): EditResult;
```

### `setRowHeight`

Function. Import it from `@rathkit/rte-core/tables`.

Sets the least height of the rows the selection covers: a number of pixels (`40`, `40px`), or nothing for automatic. Anything else
changes nothing.

```ts
export declare function setRowHeight(doc: Doc, sel: Selection, height: string | null | undefined, cell?: Path): EditResult;
```

### `setTableProperties`

Function. Import it from `@rathkit/rte-core/tables`.

Sets the properties of the table the caret is in; a property left out is left as it is. A width that is not a number with `px` or `%`
(a bare number is pixels) changes nothing at all, so a mistyped width never half-applies the dialog.

```ts
export declare function setTableProperties(doc: Doc, sel: Selection, props: TableProperties): EditResult;
```

### `splitCell`

Function. Import it from `@rathkit/rte-core/tables`.

Cuts the cell at the caret back into single cells: it keeps its content in the top left one, and the rest are blank.

```ts
export declare function splitCell(doc: Doc, sel: Selection): EditResult;
```

### `tableProperties`

Function. Import it from `@rathkit/rte-core/tables`.

The properties of the table the caret is in, or undefined outside a table.

```ts
export declare function tableProperties(doc: Doc, path: Path): TableProperties | undefined;
```

### `tables`

Constant. Import it from `@rathkit/rte-core/tables`.

The tables plugin, with the part that draws table handles in a browser. (`./plugin.ts` is the same without it.)

```ts
export declare const tables: (options?: TablesOptions) => Plugin;
```

Example:

```ts
import { createEngine, exportHtml, importHtml } from "@rathkit/rte-core";
import { tables } from "@rathkit/rte-core/tables";
import assert from "node:assert/strict";

const engine = createEngine({ doc: importHtml("<p>x</p>") });
engine.use(tables());
assert.equal(engine.commands.run("table.insert", { rows: 2, cols: 2 }), true);
assert.match(exportHtml(engine.document), /^<p>x<\/p><table><tbody><tr><td><\/td><td><\/td><\/tr><tr><td><\/td><td><\/td><\/tr><\/tbody><\/table>/);
```

### `toggleHeaderColumn`

Function. Import it from `@rathkit/rte-core/tables`.

Turns the first column into header cells (each heads its row), or back into plain cells when it already is.

```ts
export declare function toggleHeaderColumn(doc: Doc, sel: Selection): EditResult;
```

### `toggleHeaderRow`

Function. Import it from `@rathkit/rte-core/tables`.

Turns the first row into header cells, or back into plain cells when it already is.

```ts
export declare function toggleHeaderRow(doc: Doc, sel: Selection): EditResult;
```

## `@rathkit/rte-core/autoformat`

### `AutoformatOptions`

Interface. Import it from `@rathkit/rte-core/autoformat`.

Which typed shortcuts are on: block shortcuts (`# `, `> `, three backticks, three dashes), marks (`**bold**`, `_italic_`,
backticks), and links from a web address.

```ts
export interface AutoformatOptions {
    /** `# ` heading, `> ` quote, three backticks a code block, three dashes a rule. Default on. */
    readonly blocks?: boolean;
```

### `addressShortcut`

Function. Import it from `@rathkit/rte-core/autoformat`.

A web address before the caret, then a space: the address becomes a link and the space is typed after it.

```ts
export declare function addressShortcut(doc: Doc, sel: Selection, typed: string): EditResult | undefined;
```

### `autoformat`

Function. Import it from `@rathkit/rte-core/autoformat`.

The typed shortcuts plugin: `# ` makes a heading, `> ` a quote, `**bold**` bold text, a web address followed by a space a link.
One undo takes a conversion back. It is in the standard editor.

```ts
export declare function autoformat(options?: AutoformatOptions): Plugin;
```

### `blockShortcut`

Function. Import it from `@rathkit/rte-core/autoformat`.

`#` to `######` and a space make a heading of that level; `>` and a space a quote. The space is not inserted.

```ts
export declare function blockShortcut(doc: Doc, sel: Selection, typed: string): EditResult | undefined;
```

### `spanShortcut`

Function. Import it from `@rathkit/rte-core/autoformat`.

Typing the last marker of `**bold**`, `~~strike~~`, `*italic*`, `_italic_` or `` `code` `` removes the markers and marks what was
between them. The caret ends up after the text, and the next characters typed are plain. The closing marker typed is not inserted.

```ts
export declare function spanShortcut(doc: Doc, sel: Selection, typed: string): TriggerResult | undefined;
```

## `@rathkit/rte-core/find`

### `FIND_ID`

Constant. Import it from `@rathkit/rte-core/find`.

The id of the find plugin: its state is `snapshot.plugins[FIND_ID]`.

```ts
export declare const FIND_ID = "rathkit.find";
```

### `FindInfo`

Interface. Import it from `@rathkit/rte-core/find`.

What `find.set` reports: the search, every match in order, and the index of the match that is selected (-1 for none).

```ts
export interface FindInfo extends Omit<FindState, "scope"> {
    /** The search is limited to the stretch that was selected when this was switched on. It ends when the document is edited by anything but replacing here. */
    readonly inSelection: boolean;
    readonly matches: readonly Match[];
    readonly index: number;
}
```

### `Match`

Interface. Import it from `@rathkit/rte-core/find`.

One match of a search: the container it is in and the range of characters.

```ts
export interface Match {
    readonly path: Path;
    readonly from: number;
    readonly to: number;
}
```

### `Scope`

Interface. Import it from `@rathkit/rte-core/find`.

A stretch of the document, from one position to a later one: what a search limited to the selection looks inside.

```ts
export interface Scope {
    readonly from: Pos;
    readonly to: Pos;
}
```

### `Search`

Interface. Import it from `@rathkit/rte-core/find`.

A search: the text, whether case and whole words matter, whether accents are folded, and the part of the document to search.

```ts
export interface Search {
    readonly query: string;
    readonly matchCase: boolean;
    readonly wholeWord: boolean;
    /** Letters match with or without their accents (é finds e, and the other way round). Off when missing. */
    readonly foldAccents?: boolean;
    /** Only what lies wholly inside this stretch is found. Everything when missing. */
    readonly scope?: Scope | undefined;
}
```

### `currentMatch`

Function. Import it from `@rathkit/rte-core/find`.

Which match the selection is exactly on, or -1.

```ts
export declare function currentMatch(matches: readonly Match[], sel: Selection): number;
```

### `find`

Function. Import it from `@rathkit/rte-core/find`.

The find and replace plugin: case and whole-word options, next and previous, replace one or all in one undo step. It is in the
standard editor.

```ts
export declare function find(): Plugin;
```

### `findMatches`

Function. Import it from `@rathkit/rte-core/find`.

Every place the query occurs, in document order. An empty query finds nothing.

```ts
export declare function findMatches(doc: Doc, search: Search): Match[];
```

### `moveScope`

Function. Import it from `@rathkit/rte-core/find`.

The stretch after matches inside it have been replaced by `text`: its end moves with the text that came before it in the same container.

```ts
export declare function moveScope(scope: Scope, matches: readonly Match[], text: string): Scope;
```

### `replaceMatches`

Function. Import it from `@rathkit/rte-core/find`.

Replaces every match, last first so earlier ones keep their places. The text takes the formatting of what it replaces.

```ts
export declare function replaceMatches(doc: Doc, matches: readonly Match[], text: string): Doc;
```

### `replaceOne`

Function. Import it from `@rathkit/rte-core/find`.

Replaces one match and puts the caret after the new text.

```ts
export declare function replaceOne(doc: Doc, match: Match, text: string): EditResult;
```

### `scopeOf`

Function. Import it from `@rathkit/rte-core/find`.

The stretch a selection covers, from its earlier end to its later one; none when it is only a caret.

```ts
export declare function scopeOf(doc: Doc, sel: Selection): Scope | undefined;
```

### `selectMatch`

Function. Import it from `@rathkit/rte-core/find`.

Selects one match.

```ts
export declare function selectMatch(doc: Doc, matches: readonly Match[], index: number, sel: Selection): EditResult;
```

### `stepFrom`

Function. Import it from `@rathkit/rte-core/find`.

Like `stepMatch`, and says whether it had to wrap round the end of the document to find the match.

```ts
export declare function stepFrom(doc: Doc, matches: readonly Match[], sel: Selection, direction: "next" | "previous"): {
    readonly index: number;
    readonly wrapped: boolean;
};
```

### `stepMatch`

Function. Import it from `@rathkit/rte-core/find`.

The match to go to from the selection: the next one after it (or the previous one before it), wrapping round at the ends.

```ts
export declare function stepMatch(doc: Doc, matches: readonly Match[], sel: Selection, direction: "next" | "previous"): number;
```

## `@rathkit/rte-core/footnotes`

### `FootnotesOptions`

Interface. Import it from `@rathkit/rte-core/footnotes`.

How the footnotes plugin behaves: today, whether its keys (insert a note, jump between a reference and its note) are on.

```ts
export interface FootnotesOptions {
    /** Ctrl+Alt+F inserts a note, Ctrl+Alt+Shift+F jumps between a reference and its note. Default on. */
    readonly keys?: boolean;
}
```

### `createReconciler`

Function. Import it from `@rathkit/rte-core/footnotes`.

Makes the repair that keeps footnotes together: a note whose reference was deleted goes, and a reference with no note gets one.
The footnotes plugin runs it after every edit.

```ts
export declare function createReconciler(ops: Ops): (doc: Doc, sel: Selection) => EditResult;
```

### `footnotes`

Function. Import it from `@rathkit/rte-core/footnotes`.

The footnotes plugin: a numbered reference in the text and its note in a list at the end, kept together as people edit. It is in
the standard editor.

```ts
export declare function footnotes(options?: FootnotesOptions): Plugin;
```

## `@rathkit/rte-core/markdown`

### `MarkdownExportOptions`

Interface. Import it from `@rathkit/rte-core/markdown`.

How Markdown is written: whether underline, superscript and subscript are kept as inline HTML tags (otherwise they are dropped).

```ts
export interface MarkdownExportOptions {
    /**
     * Write underline, superscript and subscript as `<u>`, `<sup>` and `<sub>`, and a line break in a table cell or heading as `<br>`. The
     * reader here understands those tags, so they come back; other Markdown readers show them as HTML. Default false: those details are dropped.
     */
    readonly inlineHtml?: boolean;
}
```

### `MarkdownOptions`

Interface. Import it from `@rathkit/rte-core/markdown`.

How Markdown is read: the link schemes allowed and the SVG cleaner for images.

```ts
export interface MarkdownOptions {
    /** URL schemes a link may use besides relative and fragment addresses. Default: http, https, mailto, tel. */
    readonly linkSchemes?: readonly string[];
    /** Cleans an SVG data address, or returns undefined to refuse it. Without it, SVG images are refused. */
    readonly sanitizeSvg?: ((dataUrl: string) => string | undefined) | undefined;
    /** Largest `data:` image address, in characters. */
    readonly maxDataImageLength?: number;
    /** Keep an image whose address is relative. Default true. */
    readonly relativeImages?: boolean;
    /**
     * How deep lists and quotes nest before what is inside stays text, at most 24 whatever is given (the editor passes its content profile's
     * `maxDepth`, so a stricter profile reads less). Each level reads the lines inside it again, so this also bounds the work to 24 times the text.
     */
    readonly maxDepth?: number;
}
```

### `MarkdownPasteOptions`

Interface. Import it from `@rathkit/rte-core/markdown`.

How the Markdown plugin behaves: whether a plain-text paste is read as Markdown (`detect`, `always`, `never`), what copy writes
besides HTML and plain text, and the Markdown reading options.

```ts
export interface MarkdownPasteOptions {
    /**
     * `detect` (default): plain text that clearly looks like Markdown is read as Markdown; anything else pastes as typed.
     * `always`: every plain-text paste is read as Markdown. `never`: the plugin does nothing.
     */
    readonly paste?: "detect" | "always" | "never";
    /**
     * What copy, cut and drag write besides the editor's HTML and plain text. `"markdown"` (default) adds the selection as
     * `text/markdown`; `"plain"` also makes the plain text Markdown, for pasting into a text field; `"off"` adds nothing.
     */
    readonly copy?: "markdown" | "plain" | "off";
    /** Write underline, superscript and subscript as inline HTML when copying (see `MarkdownExportOptions`). Default false. */
    readonly inlineHtml?: boolean;
    /** URL schemes a link may use besides relative and fragment addresses. Default: http, https, mailto, tel. */
    readonly linkSchemes?: readonly string[];
    /** Largest `data:` image address, in characters. */
    readonly maxDataImageLength?: number;
}
```

### `exportMarkdown`

Function. Import it from `@rathkit/rte-core/markdown`.

The document as Markdown (CommonMark with the GitHub table, task item and strikethrough additions).

```ts
export declare function exportMarkdown(doc: Doc, options?: MarkdownExportOptions): string;
```

Example:

```ts
import { exportMarkdown, parseMarkdown } from "@rathkit/rte-core/markdown";
import assert from "node:assert/strict";

const blocks = parseMarkdown("# Hi\n\n**bold** and `code`");
assert.equal(exportMarkdown({ blocks }), "# Hi\n\n**bold** and `code`");
```

### `looksLikeMarkdown`

Function. Import it from `@rathkit/rte-core/markdown`.

Whether plain text clearly looks like Markdown: a heading, a list, a fence, a link or emphasis in a sensible place, not one stray asterisk.

```ts
export declare function looksLikeMarkdown(input: string): boolean;
```

Example:

```ts
import { looksLikeMarkdown } from "@rathkit/rte-core/markdown";
import assert from "node:assert/strict";

assert.equal(looksLikeMarkdown("# Title\n\n- one\n- two"), true);
assert.equal(looksLikeMarkdown("Just a sentence, with a * in it."), false);
```

### `markdown`

Function. Import it from `@rathkit/rte-core/markdown`.

The Markdown paste plugin: plain text that looks like Markdown is read as Markdown, and copy gives Markdown as another format. Off by default.

```ts
export declare function markdown(options?: MarkdownPasteOptions): Plugin;
```

### `parseMarkdown`

Function. Import it from `@rathkit/rte-core/markdown`.

Reads Markdown into blocks ready to insert. Never throws; anything it does not understand stays text.

```ts
export declare function parseMarkdown(source: string, options?: MarkdownOptions): Block[];
```

## `@rathkit/rte-core/word`

### `word`

Function. Import it from `@rathkit/rte-core/word`.

The Word plugin: reads lists the way word processors write them into the lists the editor has. It is in the standard editor.

```ts
export declare function word(): Plugin;
```

## `@rathkit/rte-core/svg`

### `DEFAULT_SVG_LIMITS`

Constant. Import it from `@rathkit/rte-core/svg`.

The limits the SVG cleaner uses unless it is given others: the largest input, the most elements and the deepest nesting.

```ts
export declare const DEFAULT_SVG_LIMITS: SvgLimits;
```

### `SvgLimits`

Interface. Import it from `@rathkit/rte-core/svg`.

The limits on an SVG image the cleaner will accept: its length in characters, its number of elements and its nesting depth.

```ts
export interface SvgLimits {
    /** Largest input, in characters. */
    readonly maxLength: number;
    /** Most elements allowed. */
    readonly maxElements: number;
    /** Deepest nesting allowed. */
    readonly maxDepth: number;
}
```

### `sanitizeSvg`

Function. Import it from `@rathkit/rte-core/svg`.

Returns a clean copy of an SVG document, or undefined when it cannot be read or is not an SVG picture.

```ts
export declare function sanitizeSvg(source: string, limits?: SvgLimits): string | undefined;
```

### `sanitizeSvgDataUrl`

Function. Import it from `@rathkit/rte-core/svg`.

Sanitizes an SVG data address (base64 or percent-encoded) and returns it as a base64 data address of the clean text.
Returns undefined when it is not valid SVG or cannot be made safe.

```ts
export declare function sanitizeSvgDataUrl(url: string, limits?: SvgLimits): string | undefined;
```

### `svg`

Function. Import it from `@rathkit/rte-core/svg`.

The SVG plugin: cleans SVG images of everything that can run script or load files, and lets content carry them once cleaned. It
is in the standard editor.

```ts
export declare function svg(): Plugin;
```

## `@rathkit/rte-core/images`

### `ImageUpload`

Interface. Import it from `@rathkit/rte-core/images`.

An upload in progress, or one that failed and can be retried, as `image.upload`'s state lists it.

```ts
export interface ImageUpload {
    readonly id: number;
    readonly name: string;
    readonly type: string;
    readonly size: number;
    /** From 0 to 1; stays 0 when the upload function does not report it. */
    readonly progress: number;
    readonly status: "uploading" | "failed";
    /** Why it failed, for a person to read. */
    readonly error?: string;
}
```

### `ImageUploadContext`

Interface. Import it from `@rathkit/rte-core/images`.

What an upload function is given besides the file: a signal that aborts when the person cancels, and a way to report how far it has got. A function that ignores both still works.

```ts
export interface ImageUploadContext {
    /** Aborted when the person cancels the upload (or removes it from the list). Pass it to `fetch`, or stop sending. */
    readonly signal: AbortSignal;
    /** Tells how much has been sent, from 0 to 1 (values outside that are clamped; anything else, and anything after the abort, is ignored). Drives the progress bar. */
    readonly onProgress: (fraction: number) => void;
}
```

### `ImageUploadResult`

Interface. Import it from `@rathkit/rte-core/images`.

What an upload function answers with: where the image is now, and optionally how big it is, so the page does not jump when it loads.

```ts
export interface ImageUploadResult {
    /** The address of the stored image. It is checked as a pasted image address is: a script address or a bad data address is refused. */
    readonly url: string;
    /** The image's own size in pixels, written to the image as width and height. Whole numbers from 1 to 10000; anything else is dropped. */
    readonly width?: number;
    readonly height?: number;
}
```

### `ImageUploader`

Type. Import it from `@rathkit/rte-core/images`.

Stores one image file on the host's own server. Rejecting with an `Error` fails the upload, and the message is the reason shown to the person.

```ts
export type ImageUploader = (file: File, context: ImageUploadContext) => Promise<ImageUploadResult>;
```

### `ImagesOptions`

Interface. Import it from `@rathkit/rte-core/images`.

How images are handled: where they are uploaded, how large an embedded or accepted image may be, lazy and fluid output, the alt
requirement, and what is told when one is left out.

```ts
export interface ImagesOptions {
    /**
     * Stores an image on the host's own server and returns its address, and optionally its size. When set, pasted, dropped and
     * chosen raster images are uploaded instead of being embedded in the document, so documents stay small. Nothing is sent
     * anywhere without it. If `uploadImage` is also given, this one is used (and the conflict is reported once).
     */
    readonly upload?: ImageUploader;
    /**
     * Stores an image and returns its address.
     * @deprecated Use `upload`, which also takes the image's size and is given a real `File`. This still works, reports a `deprecated` warning once, and will be removed in 1.0.
     */
    readonly uploadImage?: (file: Blob, info: {
        readonly name: string;
        readonly type: string;
        readonly size: number;
    }, control: UploadControl) => Promise<string>;
    /** Largest raster image, in bytes, that is embedded when there is no `uploadImage`. Default 512 KB. */
    readonly maxInlineImageBytes?: number;
    /** Largest image file that is read at all, in bytes. Default 20 MB. */
    readonly maxImageFileBytes?: number;
    /** Writes `loading="lazy" decoding="async"` on exported images, so a page that shows the HTML loads them as they are scrolled to. Off by default. */
    readonly lazyImages?: boolean;
    /** Writes `max-width: 100%; height: auto;` on exported images so they shrink to fit a narrow screen. Their width and height attributes stay, so the page does not jump while they load. Off by default. */
    readonly fluidImages?: boolean;
    /**
     * Makes the image dialogs, and the `image.insert` command, need a description, or the "Decorative image" box (an empty `alt`, which tells a
     * screen reader to skip it). Pasted and dropped images still go in, but each one without a description is reported (code `image-needs-alt`),
     * so the host can ask for it. The properties dialog's value then also has `decorative`. Off by default.
     */
    readonly requireAlt?: boolean;
    /** Called when an image is left out, with the reason, so the host can tell the person. */
    readonly onImageRejected?: (info: {
        readonly reason: "too-large" | "unsupported" | "upload-failed";
        readonly type: string;
        readonly size: number;
    }) => void;
}
```

### `UploadControl`

Interface. Import it from `@rathkit/rte-core/images`.

What an upload is given besides the file: a signal that aborts when the person cancels, and a way to report how far it has got. A function that ignores both still works.

```ts
export interface UploadControl {
    /** Aborted when the person cancels the upload (or removes it from the list). Pass it to `fetch`, or stop sending. */
    readonly signal: AbortSignal;
    /** Tells how much has been sent, from 0 to 1 (values outside that are clamped; anything else is ignored). Drives the progress bar. */
    readonly progress: (fraction: number) => void;
}
```

### `collectImages`

Function. Import it from `@rathkit/rte-core/images`.

Every image in the blocks, in reading order.

```ts
export declare function collectImages(blocks: readonly Block[]): Image[];
```

### `dataImageBytes`

Function. Import it from `@rathkit/rte-core/images`.

The decoded size, in bytes, of a base64 data address, without decoding it. Zero for anything else.

```ts
export declare function dataImageBytes(src: string): number;
```

### `images`

Constant. Import it from `@rathkit/rte-core/images`.

The images plugin, with the part that selects and resizes images in a browser. (`./plugin.ts` is the same without it.)

```ts
export declare const images: (options?: ImagesOptions) => Plugin;
```

### `isDataImage`

Constant. Import it from `@rathkit/rte-core/images`.

Whether an image's address is a `data:` address, which is stored in the document itself.

```ts
export declare const isDataImage: (image: Image) => boolean;
```

### `mapImages`

Function. Import it from `@rathkit/rte-core/images`.

Rewrites every image in the blocks: return a new image to replace one, or undefined to remove it. A paragraph, heading
or list item that held nothing but removed images goes with them, so removing an image leaves no empty block behind.

```ts
export declare function mapImages(blocks: readonly Block[], fn: (image: Image) => Image | undefined): Block[];
```

### `readDataImage`

Function. Import it from `@rathkit/rte-core/images`.

The type and bytes of a base64 image data address, or undefined.

```ts
export declare function readDataImage(src: string): {
    type: string;
    bytes: Uint8Array;
} | undefined;
```

### `rewriteImages`

Function. Import it from `@rathkit/rte-core/images`.

Like `mapImages`, for a rewrite that takes time (an upload). All images are handled at the same time.

```ts
export declare function rewriteImages(blocks: readonly Block[], fn: (image: Image) => Promise<Image | undefined>): Promise<Block[]>;
```

## `@rathkit/rte-core/code`

### `CODE_ID`

Constant. Import it from `@rathkit/rte-core/code`.

The id of the code blocks plugin.

```ts
export declare const CODE_ID = "rathkit.code";
```

### `CODE_LANG`

Constant. Import it from `@rathkit/rte-core/code`.

What a language may be called: lower case letters, digits and `+ # . -`, at most 32. The importer reads the same.

```ts
export declare const CODE_LANG: RegExp;
```

### `CodeLanguage`

Interface. Import it from `@rathkit/rte-core/code`.

A language the picker offers: its name in the model and in `class="language-…"`, and the words the picker shows.

```ts
export interface CodeLanguage {
    readonly value: string;
    readonly label: string;
}
```

### `CodeOptions`

Interface. Import it from `@rathkit/rte-core/code`.

How the code blocks plugin behaves. Every option has a default.

```ts
export interface CodeOptions {
    /** The languages the picker offers, in order. "Plain text" (no language) always comes first. Default `DEFAULT_LANGUAGES`. */
    readonly languages?: readonly CodeLanguage[];
    /** Tab and Shift+Tab indent and outdent the lines of a code block. Off: the browser keeps Tab for moving focus. Default on. */
    readonly tab?: boolean;
    /** What one step of indent is: a tab character or one to eight spaces. Default two spaces. */
    readonly indent?: string;
    /**
     * Colors code blocks that have a language, on the page only: the document and the HTML it saves never change. Pass `tokenize` for the
     * built-in highlighter or a function of your own. Default none.
     */
    readonly highlight?: Highlighter;
    /** Adds a "Copy code" button to the selection toolbar and the context menu. Default off. */
    readonly copy?: boolean;
}
```

### `CodeToken`

Interface. Import it from `@rathkit/rte-core/code`.

A stretch of a code block's text to style: `from` and `to` are offsets in the text, `kind` names the style (`keyword`, `string`).

```ts
export interface CodeToken {
    readonly from: number;
    readonly to: number;
    readonly kind: string;
}
```

### `DEFAULT_LANGUAGES`

Constant. Import it from `@rathkit/rte-core/code`.

The languages offered when the host gives none: the ones the built-in highlighter knows.

```ts
export declare const DEFAULT_LANGUAGES: readonly CodeLanguage[];
```

### `Highlighter`

Type. Import it from `@rathkit/rte-core/code`.

Gives the tokens of a code block's text in a language, in order and not overlapping, or none for a language it does not know. Must
be quick (it runs after each change to a code block) and must not throw; a throw is caught and the block is shown plain.

```ts
export type Highlighter = (text: string, lang: string) => readonly CodeToken[];
```

### `codeBlocks`

Constant. Import it from `@rathkit/rte-core/code`.

The code blocks plugin. With `highlight` (the built-in `tokenize`, or the host's own), code blocks that have a language are colored on
the page; the document and the HTML it saves never carry the colors. (`./plugin.ts` is the same without the page part.)

```ts
export declare const codeBlocks: (options?: CodeOptions) => Plugin;
```

### `highlightHtml`

Function. Import it from `@rathkit/rte-core/code`.

A code block's text as HTML with each token in `<span class="rte-code-KIND">`, for showing saved content highlighted outside the
editor (the editor's own HTML never has these spans). Text is escaped; tokens out of order, overlapping or of an unusable kind are
left plain.

```ts
export declare function highlightHtml(text: string, lang: string, highlight?: Highlighter): string;
```

### `indentCode`

Function. Import it from `@rathkit/rte-core/code`.

Indents (`out` false) or outdents the lines a selection inside one code block touches. A caret with nothing selected gets one step of
indent where it is. Undefined when the selection is not inside a single code block.

```ts
export declare function indentCode(ops: Ops, doc: Doc, sel: Selection, unit: string, out: boolean): EditResult | undefined;
```

### `setCodeLanguage`

Function. Import it from `@rathkit/rte-core/code`.

Sets the language of every code block the selection touches; `""` takes it away.

```ts
export declare function setCodeLanguage(ops: Ops, doc: Doc, sel: Selection, lang: string): EditResult;
```

### `tokenize`

Constant. Import it from `@rathkit/rte-core/code`.

The built-in highlighter: JavaScript and TypeScript (`js`, `ts` and the like), `python`, `css`, `json`, `html` and `xml`, and shell
(`sh`, `bash`). Kinds are `comment`, `string`, `number`, `keyword`, `literal`, `tag` and `attribute`. Other languages get no tokens.

```ts
export declare const tokenize: Highlighter;
```

## `@rathkit/rte-core/embeds`

### `EMBEDS_ID`

Constant. Import it from `@rathkit/rte-core/embeds`.

The id of the embeds plugin.

```ts
export declare const EMBEDS_ID = "rathkit.embeds";
```

### `EmbedInsert`

Interface. Import it from `@rathkit/rte-core/embeds`.

`embed.insert` takes this.

```ts
export interface EmbedInsert {
    readonly url: string;
    readonly title: string;
    readonly ratio?: Embed["ratio"] | undefined;
    readonly caption?: string | undefined;
}
```

### `EmbedsOptions`

Interface. Import it from `@rathkit/rte-core/embeds`.

How embeds are handled: the providers that may be embedded (none by default), and whether the frame loads at once or waits for Load.

```ts
export interface EmbedsOptions {
    /** The providers that may be embedded. The default, none, means no embeds. */
    readonly providers?: readonly EmbedProvider[];
    /** Show the frame while editing, without waiting for Load. Default false: a card, and no request until a person asks. */
    readonly live?: boolean;
}
```

### `embeds`

Constant. Import it from `@rathkit/rte-core/embeds`.

The embeds plugin, with the card's Load button and the frame on the page. (`./plugin.ts` is the same without them.)

```ts
export declare const embeds: (options?: EmbedsOptions) => Plugin;
```

## `@rathkit/rte-core/embeds/providers`

### `EmbedProvider`

Interface. Import it from `@rathkit/rte-core/embeds/providers`.

A provider of embedded content: which hosts it covers and how a page address becomes the player's.

```ts
export interface EmbedProvider {
    /** For the person: shown on the card. */
    readonly name: string;
    /** Host names it covers, lowercase. A host matches itself and its subdomains, never a name that only ends the same way. */
    readonly hosts: readonly string[];
    /** Turns an address (a page a person pastes, or the player's own) into the address of the player, or undefined to refuse it. Default: the address as it is. */
    readonly fromUrl?: (url: URL) => string | undefined;
}
```

### `approveEmbed`

Function. Import it from `@rathkit/rte-core/embeds/providers`.

The player address for an address, if a provider covers it: https only, no user name, no port, and the result is again an https
address of a host the same provider covers. Undefined for anything else.

```ts
export declare function approveEmbed(providers: readonly EmbedProvider[], value: string): {
    readonly src: string;
    readonly provider: EmbedProvider;
} | undefined;
```

### `openStreetMap`

Constant. Import it from `@rathkit/rte-core/embeds/providers`.

Maps from the embed address of `openstreetmap.org` (its "Share" panel gives it). The page's `frame-src` needs `https://www.openstreetmap.org`.

```ts
export declare const openStreetMap: EmbedProvider;
```

### `vimeo`

Constant. Import it from `@rathkit/rte-core/embeds/providers`.

Videos on `vimeo.com`, played from `player.vimeo.com`. The page's `frame-src` needs `https://player.vimeo.com`.

```ts
export declare const vimeo: EmbedProvider;
```

### `youtube`

Constant. Import it from `@rathkit/rte-core/embeds/providers`.

Videos on `youtube.com` and `youtu.be`, played from `youtube-nocookie.com`. The page's `frame-src` needs `https://www.youtube-nocookie.com`.

```ts
export declare const youtube: EmbedProvider;
```

## `@rathkit/rte-core/details`

### `DETAILS_ID`

Constant. Import it from `@rathkit/rte-core/details`.

The id of the collapsible sections plugin.

```ts
export declare const DETAILS_ID = "rathkit.details";
```

### `createSummaryRepair`

Function. Import it from `@rathkit/rte-core/details`.

The repair: a section whose first block is not a paragraph gets an empty summary in front, and the selection moves with its blocks.

```ts
export declare function createSummaryRepair(ops: Ops): (doc: Doc, sel: Selection) => EditResult;
```

### `details`

Constant. Import it from `@rathkit/rte-core/details`.

The collapsible sections plugin, with its part on the page. (`./plugin.ts` is the same without the page part.)

```ts
export declare const details: () => Plugin;
```

### `sectionAt`

Function. Import it from `@rathkit/rte-core/details`.

The innermost section a position is in: its path, the section, and which of its blocks holds the position (0 is the summary).

```ts
export declare function sectionAt(ops: Ops, doc: Doc, path: Path): {
    readonly path: Path;
    readonly section: Section;
    readonly index: number;
} | undefined;
```

### `setSectionOpen`

Function. Import it from `@rathkit/rte-core/details`.

Opens or closes the section at `path`; `open` undefined switches it.

```ts
export declare function setSectionOpen(ops: Ops, doc: Doc, path: Path, open?: boolean): Doc;
```

### `unwrapSection`

Function. Import it from `@rathkit/rte-core/details`.

Takes the section at `path` away, leaving its summary as a paragraph followed by its content. The selection stays on the same text.

```ts
export declare function unwrapSection(ops: Ops, doc: Doc, sel: Selection, path: Path): EditResult;
```

### `wrapInSection`

Function. Import it from `@rathkit/rte-core/details`.

Puts the selected blocks in a new open section with an empty summary, and the caret in the summary.

```ts
export declare function wrapInSection(ops: Ops, doc: Doc, sel: Selection): EditResult;
```

## `@rathkit/rte-core/presets`

### `BlockStyle`

Interface. Import it from `@rathkit/rte-core/presets`.

One named style.

```ts
export interface BlockStyle {
    /** The class name written on the block: a letter, then up to 63 letters, digits, `-` or `_`. */
    readonly name: string;
    /** What the menu shows. */
    readonly label: string;
    /** The tags it may go on: `p`, `h1` to `h6` (`h` for every heading), `ul`, `ol`, `table`. Default: `p`. Ignored for an inline style. */
    readonly blocks?: readonly string[];
    /** An inline style: it goes on selected text, written as `<span class="name">`, instead of on a block. */
    readonly inline?: boolean;
}
```

### `PresetsOptions`

Interface. Import it from `@rathkit/rte-core/presets`.

The options of `presets()`: the host's list of styles.

```ts
export interface PresetsOptions {
    /** The styles, in menu order. A style with a name that is not a plain class name, or a name used twice, is left out with a warning. */
    readonly styles: readonly BlockStyle[];
}
```

### `STYLE_NAME`

Constant. Import it from `@rathkit/rte-core/presets`.

What a style name may be.

```ts
export declare const STYLE_NAME: RegExp;
```

### `blockTag`

Constant. Import it from `@rathkit/rte-core/presets`.

The tag a block is written with, as the style list names it.

```ts
export declare const blockTag: (block: Block) => string;
```

### `presets`

Function. Import it from `@rathkit/rte-core/presets`.

The presets plugin: the `style.block` command, a Styles menu, and the importer told which classes to keep. See docs/PRESETS.md.

```ts
export declare function presets(options: PresetsOptions): Plugin;
```

## `@rathkit/rte-core/fonts`

### `FAMILY_VALUE`

Constant. Import it from `@rathkit/rte-core/fonts`.

What a family value may be: letters, digits, spaces, commas, hyphens, underscores and quotes, so it can never carry other CSS.

```ts
export declare const FAMILY_VALUE: RegExp;
```

### `FontFamily`

Interface. Import it from `@rathkit/rte-core/fonts`.

One font family the host offers.

```ts
export interface FontFamily {
    /** What the menu shows. */
    readonly label: string;
    /** The CSS `font-family` written: names and commas only (see `FAMILY_VALUE`), e.g. `Georgia, "Times New Roman", serif`. */
    readonly value: string;
}
```

### `FontSize`

Interface. Import it from `@rathkit/rte-core/fonts`.

One font size the host offers.

```ts
export interface FontSize {
    /** What the menu shows. */
    readonly label: string;
    /** The CSS `font-size` written: a number and `px`, `pt`, `em`, `rem` or `%` (see `SIZE_VALUE`), e.g. `16px`. */
    readonly value: string;
}
```

### `FontsOptions`

Interface. Import it from `@rathkit/rte-core/fonts`.

The options of `fonts()`: the host's lists, in menu order.

```ts
export interface FontsOptions {
    readonly families?: readonly FontFamily[];
    readonly sizes?: readonly FontSize[];
}
```

### `SIZE_VALUE`

Constant. Import it from `@rathkit/rte-core/fonts`.

What a size value may be.

```ts
export declare const SIZE_VALUE: RegExp;
```

### `fonts`

Function. Import it from `@rathkit/rte-core/fonts`.

The fonts plugin: `font.family` and `font.size` commands, two menus, and the importer told which values to keep. See https://rathkit.com/docs/rte/guides/fonts/.

```ts
export declare function fonts(options?: FontsOptions): Plugin;
```

## `@rathkit/rte-core/linking`

### `AnchorTarget`

Interface. Import it from `@rathkit/rte-core/linking`.

A place in the document a link can lead to (`#id`).

```ts
export interface AnchorTarget {
    readonly id: string;
    /** The words of the heading or paragraph. */
    readonly text: string;
    /** The heading level, or 0 for a paragraph with an anchor. */
    readonly level: number;
    /** Whether the id is stored in the document (true) or is the one the heading would be given (false). */
    readonly stored: boolean;
    readonly block: Paragraph | Heading;
}
```

### `LinkingOptions`

Interface. Import it from `@rathkit/rte-core/linking`.

Options for `linking`.

```ts
export interface LinkingOptions {
    /**
     * Give every heading an id from its words, so each can be linked to from outside the document. A heading gets it once the caret has
     * left it, and keeps it when its words change later. Default off: a heading gets an id only when a link in the document points to it.
     */
    readonly headingIds?: boolean;
    /** Opens an address that is not a place in the document. Default: a new tab, with no access back to this page. */
    readonly openLink?: (href: string) => void;
    /** A web or mail address pasted on its own becomes a link; pasted over selected text, it links that text instead of replacing it. Default on. */
    readonly pasteLinks?: boolean;
}
```

### `TocEntry`

Interface. Import it from `@rathkit/rte-core/linking`.

One heading of a table of contents.

```ts
export interface TocEntry {
    readonly level: number;
    readonly text: string;
    /**
     * Its id: the stored one, or the one it would be given (the same one `linking` stores when a link points to it). An id that is not
     * stored is not in the HTML: store them with `withHeadingIds(doc)` before writing the document out.
     */
    readonly id: string;
}
```

### `anchorTargets`

Function. Import it from `@rathkit/rte-core/linking`.

The places a link can lead to, in document order: every heading (with its stored id, or the one it would be given) and every paragraph
with an anchor. A generated id never repeats one in use: `-2`, `-3` and so on are added.

```ts
export declare function anchorTargets(doc: Doc): AnchorTarget[];
```

### `linking`

Function. Import it from `@rathkit/rte-core/linking`.

The linking plugin: `anchor.set` and its dialog, `anchor.targets` (the places a link can lead to, which the link dialog lists),
`link.open` and its button with Ctrl or Cmd+click, the repairs that keep ids single and store a heading's id once a link points to
it, and a web or mail address pasted over selected text linking it. See docs/LINKS.md.

```ts
export declare function linking(options?: LinkingOptions): Plugin;
```

### `slugOf`

Function. Import it from `@rathkit/rte-core/linking`.

The id a heading with these words is given: lower case, accents taken off, anything but letters and digits made a single `-`, at most
60 characters, starting with a letter (`h-` is put in front otherwise, and in front of what would look like a footnote's id).

```ts
export declare function slugOf(text: string): string;
```

### `tableOfContents`

Constant. Import it from `@rathkit/rte-core/linking`.

The headings of a document, with their ids, for a table of contents. Headings with no words are left out.

```ts
export declare const tableOfContents: (doc: Doc) => TocEntry[];
```

### `withHeadingIds`

Function. Import it from `@rathkit/rte-core/linking`.

The document with every heading's id stored: the ones `tableOfContents` and `anchorTargets` report for headings that have none.
Call it before writing the document out when a table of contents made from it must lead somewhere.

```ts
export declare function withHeadingIds(doc: Doc): Doc;
```

## `@rathkit/rte-core/decorations`

### `DECORATIONS_ID`

Constant. Import it from `@rathkit/rte-core/decorations`.

The plugin id of `decorations()`.

```ts
export declare const DECORATIONS_ID = "rathkit.decorations";
```

### `DecorationLayer`

Interface. Import it from `@rathkit/rte-core/decorations`.

The highlights under one name. Draw them by styling `::highlight(name)`. Experimental.

```ts
export interface DecorationLayer {
    /** Highlights the text between two positions under `id`, replacing what the id had. False when the range is empty or outside the document, or the plugin is not in an editor. */
    set(id: string, from: Pos, to: Pos): boolean;
    /** Where the highlight is now; null when there is none under this id, or its text is gone. */
    get(id: string): Span | null;
    /** The ids whose highlight holds this position, both ends included. */
    at(pos: Pos): string[];
    /** Takes the highlight away for good. False when there was none. */
    delete(id: string): boolean;
    /** The highlight as data to store; null when its text is gone, so keep what you saved before. */
    save(id: string): SavedHighlight | null;
    /** Puts a saved highlight back on its words. False when they cannot be found, and then nothing changes. */
    restore(id: string, saved: SavedHighlight): boolean;
    /** Called once per turn with the ids that edits moved, lost or brought back. Your own calls are not reported. */
    subscribe(listener: (changed: readonly string[]) => void): Unsubscribe;
}
```

### `Decorations`

Interface. Import it from `@rathkit/rte-core/decorations`.

The decorations plugin: one for each editor. Experimental.

```ts
export interface Decorations extends Plugin {
    /** The highlights under a name, which is also the CSS highlight name. The same object each time. */
    layer(name: string): DecorationLayer;
}
```

### `SavedHighlight`

Interface. Import it from `@rathkit/rte-core/decorations`.

A highlight as plain data an app can store. `v` is the format.

```ts
export interface SavedHighlight {
    readonly v: 1;
    readonly from: Pos;
    readonly to: Pos;
    /** The highlighted words, paragraphs separated by line breaks. */
    readonly text: string;
    /** Up to 32 characters before and after them. */
    readonly before: string;
    readonly after: string;
}
```

### `Span`

Interface. Import it from `@rathkit/rte-core/decorations`.

A stretch of text, `from` before `to` in reading order.

```ts
export interface Span {
    readonly from: Pos;
    readonly to: Pos;
}
```

### `decorations`

Function. Import it from `@rathkit/rte-core/decorations`.

The decorations plugin: highlights that follow edits, drawn without changing the document. Make one for each editor. Experimental.

```ts
export declare function decorations(): Decorations;
```

## `@rathkit/rte-core/html`

### `DEFAULT_MAX_DEPTH`

Constant. Import it from `@rathkit/rte-core/html`.

Deepest nesting read when the caller does not say.

```ts
export declare const DEFAULT_MAX_DEPTH = 100;
```

### `HElement`

Interface. Import it from `@rathkit/rte-core/html`.

An element: its lower-case tag name, its attributes with decoded values, and what is inside it.

```ts
export interface HElement {
    readonly type: "el";
    readonly tag: string;
    readonly attrs: Readonly<Record<string, string>>;
    readonly children: HNode[];
}
```

### `HNode`

Type. Import it from `@rathkit/rte-core/html`.

An element or a run of text.

```ts
export type HNode = HElement | HText;
```

### `HText`

Interface. Import it from `@rathkit/rte-core/html`.

Text, with entities decoded.

```ts
export interface HText {
    readonly type: "text";
    readonly text: string;
}
```

### `parseHtml`

Function. Import it from `@rathkit/rte-core/html`.

Parses markup into nodes. Tag and attribute names are lower-cased and entities in text and values are decoded. An element
that would nest deeper than `maxDepth` is left out and what is inside it stays in the deepest element allowed, so the tree is
never deeper than that however the markup is written.

```ts
export declare function parseHtml(source: string, maxDepth?: number): HNode[];
```

## `@rathkit/rte-core/upgrade`

### `UpgradeOptions`

Type. Import it from `@rathkit/rte-core/upgrade`.

The standard editor's options, without the two the upgraded element answers.

```ts
export type UpgradeOptions = Omit<StandardOptions, "element" | "html">;
```

### `Upgraded`

Interface. Import it from `@rathkit/rte-core/upgrade`.

What `upgrade` made: the editor, its writing area, and the way back.

```ts
export interface Upgraded {
    readonly editor: Editor;
    /** The writing area: a new element before a textarea, or the upgraded element itself. */
    readonly element: HTMLElement;
    /** Writes the document into the textarea now. Only needed to read it in the same turn as an `editor.setHtml`. */
    sync(): void;
    /** Takes the editor away. `revert` puts the starting content back; otherwise the element keeps the document as it is now. */
    destroy(options?: {
        readonly revert?: boolean;
    }): void;
}
```

### `upgrade`

Function. Import it from `@rathkit/rte-core/upgrade`.

Upgrades `target`. Asked twice about the same element, answers with what it made the first time.

```ts
export declare function upgrade(target: HTMLElement, options?: UpgradeOptions): Upgraded;
```

## `@rathkit/rte-core/modes`

### `MODE_ID`

Constant. Import it from `@rathkit/rte-core/modes`.

The plugin id: one mode per editor.

```ts
export declare const MODE_ID = "rathkit.mode";
```

### `Mode`

Type. Import it from `@rathkit/rte-core/modes`.

`inline`: text with marks and line breaks. `single-line`: the same on one line. `plain`: text and line breaks only.

```ts
export type Mode = "inline" | "single-line" | "plain";
```

### `mode`

Function. Import it from `@rathkit/rte-core/modes`.

Keeps the editor to inline text, a single line or plain text. Use one, with no plugin that adds blocks.

```ts
export declare function mode(kind: Mode): Plugin;
```

### `plainText`

Function. Import it from `@rathkit/rte-core/modes`.

The words of a document read in a mode, one line per paragraph, joined with newlines.

```ts
export declare function plainText(doc: Doc): string;
```

## `@rathkit/rte-core/suggest`

### `SuggestOptions`

Interface. Import it from `@rathkit/rte-core/suggest`.

What the suggestions plugin takes: the character that starts a query, a label for assistive technology, the search, and what an item inserts.

```ts
export interface SuggestOptions<T extends Suggestion = Suggestion> {
    /** What starts a query, at the start of a word: "@", "#", "/". */
    readonly trigger: string;
    /** Names the list for assistive technology. */
    readonly label: string;
    /** Finds what matches. It may take time: `signal` is aborted when the answer is no longer wanted. */
    readonly search: (query: string, signal: AbortSignal) => readonly T[] | Promise<readonly T[]>;
    /** What a choice puts in the text. Default: the trigger and the label, linked to `href` when there is one. */
    readonly insert?: (item: T) => {
        readonly text: string;
        readonly href?: string;
    };
    /** The most suggestions shown. Default 8. */
    readonly limit?: number;
    /** The most characters of a query. Default 30. */
    readonly longest?: number;
    /** What is announced when the list changes. Default: "3 suggestions". */
    readonly announce?: (count: number) => string;
}
```

### `Suggestion`

Interface. Import it from `@rathkit/rte-core/suggest`.

One suggestion. `detail` is shown beside the label; `href`, when the editor allows the address, makes what is put in a link.

```ts
export interface Suggestion {
    readonly label: string;
    readonly detail?: string;
    readonly href?: string;
}
```

### `suggest`

Function. Import it from `@rathkit/rte-core/suggest`.

The plugin. Add one for each trigger.

```ts
export declare function suggest<T extends Suggestion = Suggestion>(options: SuggestOptions<T>): Plugin;
```

## `@rathkit/rte-core/standard`

### `StandardOptions`

Interface. Import it from `@rathkit/rte-core/standard`.

What `createEditor` takes: the editor's options without `plugins`, plus the switches of the standard plugins and the image policy.

```ts
export interface StandardOptions extends Omit<EditorOptions, "plugins">, StandardPluginOptions {
}
```

### `StandardPluginOptions`

Interface. Import it from `@rathkit/rte-core/standard`.

Which standard plugins to use, and how.

```ts
export interface StandardPluginOptions extends ImagesOptions {
    /**
     * For a field that is not a whole document: `inline` text with line breaks, a `single-line`, or `plain` text. Lists, tables,
     * footnotes and images are then left out, whatever their options say. See https://rathkit.com/docs/rte/guides/editing-modes/.
     */
    readonly mode?: Mode;
    /** Options for lists, or `false` to leave lists out. */
    readonly lists?: ListsOptions | false;
    /** Options for the typed shortcuts (headings, quotes, bold and the rest, links), or `false` to leave them out. */
    readonly autoformat?: AutoformatOptions | false;
    /** `false` to leave find and replace out. */
    readonly find?: false;
    /** Options for tables, or `false` to leave tables out. */
    readonly tables?: TablesOptions | false;
    /** Options for footnotes, or `false` to leave them out. */
    readonly footnotes?: FootnotesOptions | false;
    /** Options for anchors, heading ids, opening links and pasting an address over text, or `false` to leave them out. */
    readonly linking?: LinkingOptions | false;
    /** More plugins, added after the standard ones. */
    readonly plugins?: readonly Plugin[];
}
```

### `createEditor`

Function. Import it from `@rathkit/rte-core/standard`.

Makes the standard editor in an element: lists, tables, find, typed shortcuts, footnotes, links and images, with the options
given. Markdown and the other opt-in plugins are added through `plugins`.

```ts
export declare function createEditor(options: StandardOptions): Editor;
```

### `standardPlugins`

Function. Import it from `@rathkit/rte-core/standard`.

The standard plugins, for hosts that build their own editor but want the usual parts.

```ts
export declare function standardPlugins(options?: StandardPluginOptions): Plugin[];
```
