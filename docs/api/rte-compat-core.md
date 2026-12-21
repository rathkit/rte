---
title: "@rathkit/rte-compat-core"
description: "The shared part of the compatibility packages: a table of what each setting of another editor comes to here, and the code that builds an editor from it."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

`@rathkit/rte-compat-core` 0.7.0-beta.2

The shared part of the compatibility packages: a table of what each setting of another editor comes to here, and the code that builds an editor from it.

## Example

This is the example in the package README, built and run as written by the checks in `docs/SUPPORT.md`.

```js
import { defineCompat } from "@rathkit/rte-compat-core";

// A compatibility package is a table like this, one row for each setting, method and event of the other editor.
const compat = defineCompat({
  product: "Other", version: "1.0", source: "its documentation",
  options: [["html", "mapped", "the starting HTML", (value, plan) => { plan.html = String(value); }]],
  methods: [["getHtml", "mapped", "the document as HTML", (surface) => surface.html()]],
  events: [["text-change", "mapped", "after each edit", "change", (html) => [html]]],
});

const editor = compat.mount(document.querySelector("#editor"), { html: "<p>Hello</p>" });
editor.on("text-change", (html) => console.log(html));
```

## `@rathkit/rte-compat-core`

### `Apply`

Type. Import it from `@rathkit/rte-compat-core`.

Reads a value into the plan.

```ts
export type Apply = (value: any, plan: Plan, all: Readonly<Record<string, unknown>>) => void;
```

### `Compat`

Interface. Import it from `@rathkit/rte-compat-core`.

A compatibility package once defined: its table, and the functions that use it.

```ts
export interface Compat {
    readonly product: string;
    readonly version: string;
    readonly source: string;
    /** The table, for tests and for a report of what is supported. */
    readonly coverage: {
        readonly options: readonly Row[];
        readonly methods: readonly Row[];
        readonly events: readonly Row[];
    };
    /** Reads a settings object into a plan, without building anything. */
    plan(options: Record<string, unknown>, mount?: MountOptions): Plan;
    /** Builds the editor inside `host` and returns the other editor's methods over it. */
    mount(host: HTMLElement, options?: Record<string, unknown>, mount?: MountOptions): Instance;
}
```

### `CompatDefinition`

Interface. Import it from `@rathkit/rte-compat-core`.

What a compatibility package says about itself.

```ts
export interface CompatDefinition {
    /** The product's name, as its own documentation spells it. */
    product: string;
    /** The version of the product's documentation the table was written against. */
    version: string;
    /** Where the table's rows were read from, for whoever extends it. */
    source: string;
    options: readonly OptionEntry[];
    methods: readonly MethodEntry[];
    events: readonly EventEntry[];
    /** Setting names that are really one setting nested in another (`a.b`): the table lists them by their dotted path, and a value is looked up the same way. */
    dotted?: boolean;
}
```

### `EventEntry`

Type. Import it from `@rathkit/rte-compat-core`.

An event of the other editor: the name, how it is handled, a note, and (when it has an effect) which of ours it follows and what its listeners get.

```ts
export type EventEntry = readonly [name: string, fit: Fit, note: string, ours?: OurEvent | readonly OurEvent[], payload?: (detail: any, surface: Surface, ours: OurEvent) => unknown[]];
```

### `Finding`

Interface. Import it from `@rathkit/rte-compat-core`.

What one setting came to when a plan was made: the row, and whether it was given.

```ts
export interface Finding extends Row {
    readonly kind: "option" | "method" | "event";
}
```

### `Fit`

Type. Import it from `@rathkit/rte-compat-core`.

How a setting, method or event of the other editor is handled: `mapped` (same behavior), `approximated` (close, the note says how), `ignored` (accepted, has no effect here) or `refused` (not supported: a warning, or an error in strict mode).

```ts
export type Fit = "mapped" | "approximated" | "ignored" | "refused";
```

### `HtmlBlock`

Interface. Import it from `@rathkit/rte-compat-core`.

A block found by `blocksOf`: its tag, the text inside the start tag, and the HTML between the start and end tags.

```ts
export interface HtmlBlock {
    tag: string;
    attrs: string;
    inner: string;
}
```

### `HtmlPiece`

Type. Import it from `@rathkit/rte-compat-core`.

One piece of some HTML: a run of text, or a tag (`close` for an end tag). `start` and `end` are positions in the HTML.

```ts
export type HtmlPiece = {
    text: string;
    start: number;
    end: number;
} | {
    tag: string;
    close: boolean;
    attrs: string;
    start: number;
    end: number;
};
```

### `Instance`

Interface. Import it from `@rathkit/rte-compat-core`.

The instance a page keeps using: the other editor's methods and events, over ours.

```ts
export interface Instance {
    /** Our editor element, for the day the page stops using the other editor's methods. */
    readonly element: RteEditorElement;
    /** The editor, as a promise (it is built when the element connects). */
    whenReady(): Promise<Editor>;
    /** What the settings came to. */
    readonly plan: Readonly<Plan>;
    /** Registers a listener for an event of the other editor. Returns the function that removes it. */
    on(event: string, listener: (...args: any[]) => void): () => void;
    /** Registers a listener that is removed after its first call. */
    once(event: string, listener: (...args: any[]) => void): () => void;
    /** Removes one listener (or all of an event's, without a listener). */
    off(event: string, listener?: (...args: any[]) => void): void;
    /** Calls a method of the other editor by name, for code that has the name as a string. Throws for a method with no effect here, in strict mode. */
    call(method: string, ...args: unknown[]): unknown;
    /** The surface the methods work on. */
    readonly surface: Surface;
    [method: string]: any;
}
```

### `MethodEntry`

Type. Import it from `@rathkit/rte-compat-core`.

A method of the other editor, and what it does here.

```ts
export type MethodEntry = readonly [name: string, fit: Fit, note: string, impl?: (this: Instance, surface: Surface, ...args: any[]) => unknown];
```

### `MountOptions`

Interface. Import it from `@rathkit/rte-compat-core`.

Options for making an instance.

```ts
export interface MountOptions {
    /** Throw on a setting, method or event that is `refused` or unknown, instead of reporting it. */
    strict?: boolean;
    /** Called with each finding that is not `mapped`, as the plan is made (default: `console.warn` once for each refused or unknown name). */
    onFinding?: (finding: Finding) => void;
}
```

### `NameRule`

Type. Import it from `@rathkit/rte-compat-core`.

A rule for `classify`: the names it covers (a pattern), how they are handled, and why.

```ts
export type NameRule = readonly [match: RegExp, fit: Fit, note: string];
```

### `OptionEntry`

Type. Import it from `@rathkit/rte-compat-core`.

A setting: name, how it is handled, a note, and (when it has an effect) the code that reads its value.

```ts
export type OptionEntry = readonly [name: string, fit: Fit, note: string, apply?: Apply];
```

### `OurEvent`

Type. Import it from `@rathkit/rte-compat-core`.

One of our five events.

```ts
export type OurEvent = "ready" | "change" | "focus" | "blur" | "selection";
```

### `Plan`

Interface. Import it from `@rathkit/rte-compat-core`.

Everything a settings object comes to, before an editor is built.

```ts
export interface Plan {
    /** The name screen readers announce for the writing area. */
    label: string;
    /** The starting HTML. */
    html: string;
    readOnly: boolean;
    disabled: boolean;
    placeholder?: string;
    maxlength?: number;
    spellcheck?: boolean;
    /** `strict`, `standard` or `loose`: what is kept when HTML is read. */
    content?: "strict" | "standard" | "loose";
    /** Our toolbar layout string, when the settings chose the buttons. `false` for no toolbar. */
    layout?: string | false;
    /** Whether the toolbar sticks to the top of the window while the page scrolls. */
    sticky?: boolean;
    /** The theme of the styled interface. */
    scheme?: "light" | "dark";
    /** Focus the editor once it is built. */
    autofocus?: boolean;
    /** Listeners the settings gave (callbacks in the settings object), by the other editor's event names; registered once the instance exists. */
    on: Record<string, ((...args: any[]) => void)[]>;
    /** More attributes for the styled interface (`<rte-ui>`), such as `selection-toolbar` or `status`. */
    ui: Record<string, string>;
    /** What only code can give the editor (an upload function, more plugins): the `options` property of the element. */
    options: Record<string, unknown>;
    /** What each given setting came to, in the order given. Settings the table does not know are `refused`. */
    findings: Finding[];
}
```

### `Row`

Interface. Import it from `@rathkit/rte-compat-core`.

One line of a coverage table.

```ts
export interface Row {
    readonly name: string;
    readonly fit: Fit;
    /** In our own words: what happens, or why nothing does. */
    readonly note: string;
}
```

### `Surface`

Interface. Import it from `@rathkit/rte-compat-core`.

What a method can reach: the editor behind the element, and the plain operations over it.

```ts
export interface Surface {
    readonly element: RteEditorElement;
    /** The editor, once it is built (`undefined` before). */
    readonly editor: Editor | undefined;
    whenReady(): Promise<Editor>;
    html(): string;
    setHtml(html: string): void;
    text(): string;
    focus(): void;
    blur(): void;
    setReadOnly(value: boolean): void;
    setDisabled(value: boolean): void;
    /** Runs a command by name. `false` when it does not apply or the editor is not ready. */
    run(command: string, argument?: unknown): boolean;
    /** The state of a command: `{ enabled, active, value }`. */
    state(command: string): {
        enabled: boolean;
        active: boolean;
        value: unknown;
    } | undefined;
    /** Listens for one of our events (`ready`, `change`, `focus`, `blur`, `selection`); returns the function that stops it. */
    listen(event: OurEvent, fn: (detail: any) => void): () => void;
    /** The settings the instance was made from. */
    readonly options: Readonly<Record<string, unknown>>;
    /** The plan the instance was built from. */
    readonly plan: Readonly<Plan>;
    /** Takes the editor down and puts the host back as it was found. */
    destroy(): void;
}
```

### `attrOf`

Function. Import it from `@rathkit/rte-compat-core`.

The value of an attribute written as name="value" inside the text of a start tag.

```ts
export declare function attrOf(attrs: string, name: string): string | undefined;
```

### `blocksOf`

Function. Import it from `@rathkit/rte-compat-core`.

The outermost elements of the given tags, in order, with what is inside each (nesting of the same tag is followed). Text outside them is left out.

```ts
export declare function blocksOf(html: string, tags: readonly string[]): HtmlBlock[];
```

### `classify`

Function. Import it from `@rathkit/rte-compat-core`.

Rows for the documented names that no explicit row covers, by the first rule whose pattern matches. The last rule should match everything, so no
documented name is left without a row. The rows have no code behind them, so their fit is `ignored` or `refused`.

```ts
export declare function classify(names: readonly string[], taken: readonly string[], rules: readonly NameRule[]): [string, Fit, string][];
```

### `defineCompat`

Function. Import it from `@rathkit/rte-compat-core`.

Defines a compatibility package from its table.

```ts
export declare function defineCompat(def: CompatDefinition): Compat;
```

### `htmlFromText`

Function. Import it from `@rathkit/rte-compat-core`.

The HTML of a text: each line a paragraph, with the characters that mean something in HTML written as text.

```ts
export declare function htmlFromText(text: string): string;
```

### `layoutFrom`

Function. Import it from `@rathkit/rte-compat-core`.

A toolbar layout string from the names the other editor uses for its buttons. `names` is a list, or a list of lists for groups; `map` says
which of our item ids each name is (one, several, or none for a button we have no item for). Names not in `map` are left out; the result
says which, so a caller can report them.

```ts
export declare function layoutFrom(names: readonly (string | readonly string[])[], map: Readonly<Record<string, string | readonly string[] | null>>): {
    layout: string;
    left: string[];
};
```

### `scanHtml`

Function. Import it from `@rathkit/rte-compat-core`.

The pieces of some HTML, read in one pass with no patterns that can backtrack: a `<` that does not start a tag is text.

```ts
export declare function scanHtml(html: string): HtmlPiece[];
```

### `textFromHtml`

Function. Import it from `@rathkit/rte-compat-core`.

The text of some HTML with its tags left out and its character references read.

```ts
export declare function textFromHtml(html: string): string;
```

### `unescapeHtml`

Function. Import it from `@rathkit/rte-compat-core`.

Reads the character references for the characters that mean something in HTML (and the quote).

```ts
export declare function unescapeHtml(text: string): string;
```

### `words`

Function. Import it from `@rathkit/rte-compat-core`.

The names in a string of words separated by spaces: how a package writes down the documented names it was researched against.

```ts
export declare function words(list: string): string[];
```
