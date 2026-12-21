---
title: "@rathkit/rte-ui"
description: "The styled editor interface: a toolbar and dialogs on the headless layer, themeable with tokens, presets, icons and messages."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

`@rathkit/rte-ui` 0.7.0-beta.2

The styled editor interface: a toolbar and dialogs on the headless layer, themeable with tokens, presets, icons and messages.

## Entry points

| Import | Names |
| --- | --- |
| `@rathkit/rte-ui` | 15 |
| `@rathkit/rte-ui/standard` | 1 |
| `@rathkit/rte-ui/element` | 2 |
| `@rathkit/rte-ui/element/define` | 0 |

## Example

This is the example in the package README, built and run as written by the checks in `docs/SUPPORT.md`.

```js
import { createEditor } from "@rathkit/rte-core/standard";
import { createStandardUi } from "@rathkit/rte-ui/standard";
import "@rathkit/rte-ui/base.css";
import "@rathkit/rte-themes/light.css";

const root = document.createElement("div");
document.body.append(root);
const surface = document.createElement("div");
surface.setAttribute("aria-label", "Body");

const editor = createEditor({ element: surface, html: "<p>Hello</p>" });
editor.subscribe(() => console.log(editor.getHtml()));
createStandardUi(editor, { root, style: { theme: "light" } });
```

## `@rathkit/rte-ui`

### `CatalogEditor`

Type. Import it from `@rathkit/rte-ui`.

The editor parts the catalog reads: its items, its commands and its keys.

```ts
export type CatalogEditor = Pick<HeadlessEditor, "ui" | "commands" | "keymap">;
```

### `DEFAULT_MESSAGES`

Constant. Import it from `@rathkit/rte-ui`.

The words the interface says, by message id, in English. A host passes its own to translate them.

```ts
export declare const DEFAULT_MESSAGES: Readonly<Record<string, Message>>;
```

### `Message`

Type. Import it from `@rathkit/rte-ui`.

What a key says: words, with `{name}` for a value, or a plural message.

```ts
export type Message = string | PluralMessage;
```

### `MessageKey`

Type. Import it from `@rathkit/rte-ui`.

Words the interface says, by stable id. Each has a default in English; this table is also the way to translate it.

```ts
export type MessageKey = "toolbar.label" | "toolbar.more" | "floating.label" | "context.label" | "dialog.ok" | "dialog.cancel" | "dialog.failed" | "field.required" | "field.url" | "field.choose" | "toggle.on" | "toggle.off" | "status.words" | "status.characters" | "status.selection" | "source.label" | "shortcuts.title" | "shortcuts.action" | "shortcuts.keys" | "shortcuts.close" | "shortcuts.leave" | "shortcuts.leaveKeys" | "find.find" | "find.replaceWith" | "find.previous" | "find.next" | "find.close" | "find.matchCase" | "find.wholeWord" | "find.replace" | "find.replaceAll" | "find.none" | "find.count" | "find.total" | "imageDialog.tabs" | "imageDialog.tabUpload" | "imageDialog.tabAddress" | "imageDialog.drop" | "imageDialog.dropTouch" | "imageDialog.chosen" | "imageDialog.noFile" | "imageDialog.notImage" | "find.foldAccents" | "find.inSelection" | "find.needSelection" | "find.wrapped"
/**
 * Rename any item: `item.bold`, `item.link`;
```

### `MessagePack`

Interface. Import it from `@rathkit/rte-ui`.

A language for the interface: plain data, kept in a module of its own so it is loaded only when it is wanted. It is a part of a style,
so `ui.setStyle({ ...style, ...pack })` puts it in place. Keys it lacks are said in English.

```ts
export interface MessagePack {
    /** The language, as a BCP 47 tag (`de`, `ar`, `pt-BR`): it picks the plural rules and the way numbers are written. */
    readonly locale: string;
    /** Which way the language runs. `rtl` mirrors the toolbar, menus, tooltips and dialogs. Default: as the page around the editor. */
    readonly dir?: "ltr" | "rtl";
    readonly messages: Readonly<Partial<Record<MessageKey, Message>>>;
}
```

### `PartContext`

Interface. Import it from `@rathkit/rte-ui`.

What a replacement part gets: the same headless state the default part uses, and a way to run the item.

```ts
export interface PartContext {
    readonly item: UiItem;
    readonly state: ItemState;
    /** Runs the item's command (a toggle or button) or, for a select, with the chosen value. */
    run(value?: unknown): boolean;
}
```

### `PartName`

Type. Import it from `@rathkit/rte-ui`.

The parts the interface is made of. Selectors and `classes` address them by these names (as `data-rte-part`).

```ts
export type PartName = "root" | "toolbar" | "button" | "select" | "separator" | "icon" | "label" | "content" | "menu-host" | "menu" | "menu-item" | "menu-separator" | "menu-keys" | "swatch" | "tooltip" | "status" | "source" | "shortcuts" | "floating" | "findbar" | "find-line" | "find-row" | "find-label" | "find-field" | "find-count" | "uploads" | "upload" | "tabs" | "tab" | "drop-zone" | "drop-note" | "upload-name" | "upload-bar" | "upload-note" | "dialog" | "dialog-title" | "field-row" | "field-label" | "field-check" | "field" | "field-error" | "dialog-error" | "actions" | "action";
```

### `PluralMessage`

Interface. Import it from `@rathkit/rte-ui`.

Words that depend on a number: one form for each plural category the language has (the categories of `Intl.PluralRules`, such as
`one`, `two`, `few` and `many`), and `other`, which every language has and which is used when a form is missing.

```ts
export interface PluralMessage {
    readonly zero?: string;
    readonly one?: string;
    readonly two?: string;
    readonly few?: string;
    readonly many?: string;
    readonly other: string;
}
```

### `StyleProvider`

Interface. Import it from `@rathkit/rte-ui`.

Everything about how the interface looks, as plain data. No code is needed for the first four.

```ts
export interface StyleProvider {
    /** A preset name from `@rathkit/rte-themes` (`light`, `dark`, `auto`, `high-contrast`). Load that theme's CSS file. */
    readonly theme?: string;
    readonly scheme?: "light" | "dark";
    readonly density?: "compact" | "comfortable";
    /** Token values, applied as custom properties on the root: beats the preset. */
    readonly tokens?: Partial<Record<TokenName, string>>;
    /** SVG markup (trusted: it is yours) or a function that makes a node. Missing names fall back to the defaults, if any. */
    readonly icons?: Readonly<Record<string, string | (() => Node)>>;
    /** Extra classes added to every element of a part, for utility-class systems. */
    readonly classes?: Partial<Record<PartName, string>>;
    /** Words, by stable id, over the English defaults. A plural message picks its form by the language in `locale`. */
    readonly messages?: Partial<Record<MessageKey, Message>>;
    /**
     * The interface's language (a BCP 47 tag): set as `lang` on the interface, not on the writing area, and used for plural rules and
     * numbers. Default: none, and English plural rules.
     */
    readonly locale?: string;
    /** The interface's direction, set as `dir` on the interface, not on the writing area. Default: as the page around the editor. */
    readonly dir?: "ltr" | "rtl";
    /** The one code hook, a last resort: replace the element of a part. It must follow the same accessibility rules. */
    readonly parts?: {
        readonly button?: (context: PartContext) => HTMLElement;
    };
}
```

### `Ui`

Interface. Import it from `@rathkit/rte-ui`.

The styled interface that was built: its root, its toolbar, whether the editor fills the window, and what takes it away.

```ts
export interface Ui {
    readonly root: HTMLElement;
    readonly toolbar: Toolbar;
    /** Whether the editor fills the window. */
    readonly fullscreen: boolean;
    /** Fills the window with the editor, or puts it back. Works with or without the button. */
    setFullscreen(on: boolean): void;
    /** Changes how the interface looks, now: nothing is rebuilt. */
    setStyle(next: StyleProvider): void;
    /** Says something to assistive technology. */
    announce(message: string): void;
    destroy(): void;
}
```

### `UiEditor`

Type. Import it from `@rathkit/rte-ui`.

What the interface needs of an editor: the headless needs, and the element that is the editing surface.

```ts
export type UiEditor = HeadlessEditor & {
    readonly element: HTMLElement;
    /** Words and characters, for the status line. Without it there is no status line. */
    counts?(): {
        readonly document: Counts;
        readonly selection: Counts;
    };
    /** The document as HTML, for the source view. Without it there is no source view. */
    getHtml?(separator?: string): string;
    /** The part of the page between two positions, for painting matches. Without it matches are not painted. */
    rangeFor?(from: {
        path: number[];
        offset: number;
    }, to: {
        path: number[];
        offset: number;
    }): Range | null;
    /** Where the editor's content policy is read: the schemes an address field accepts. Without it, http, https, mailto and tel. */
    readonly engine?: {
        readonly importOptions: {
            readonly linkSchemes?: readonly string[] | undefined;
        };
    };
};
```

### `UiOptions`

Interface. Import it from `@rathkit/rte-ui`.

What `createUi` takes: the root element, the style provider, a count of words and characters, the toolbar layout, the messages and the theme.

```ts
export interface UiOptions {
    /** The element the interface is built in. It gets the `rte-root` class. */
    readonly root: HTMLElement;
    readonly style?: StyleProvider;
    /** A line under the writing area with the number of words and characters. Default: on, when the editor can count. */
    readonly status?: boolean;
    /** Which set of interface items to draw. Default: the main toolbar. */
    readonly slot?: string;
    /** Which of those items, in what order, when each shows, and how the toolbar behaves when there is not room. */
    readonly toolbar?: UiToolbarConfig;
    /** A toolbar button that lets the editor fill the window; Escape leaves. Default: off. */
    readonly fullscreen?: boolean;
    /**
     * A short row of formatting controls over selected text (the items of the `toolbar.floating` slot; when the slot is empty it gets the
     * common formatting controls). Default: off. It stays out of the way of touch selection, and Alt+F10 moves the focus into it.
     */
    readonly selectionToolbar?: boolean;
    /**
     * A menu of commands at the pointer on a right click (the items of the `menu.context` slot; when empty it gets undo, redo and the common
     * formatting controls). Default: off. It replaces the browser's menu, spelling suggestions included, so Shift + right click still opens the
     * browser's own, and a touch long-press is left to the browser.
     */
    readonly contextMenu?: boolean;
    /**
     * Style that every `setStyle` is layered on top of: icons and messages given here stay unless the new style gives the same name.
     * This is how the standard interface keeps its default icons when the theme is switched.
     */
    readonly defaults?: Pick<StyleProvider, "icons" | "messages">;
}
```

### `UiToolbarConfig`

Interface. Import it from `@rathkit/rte-ui`.

The styled toolbar: what is in it (see `ToolbarConfig`), and how it sits on the page.

```ts
export interface UiToolbarConfig extends ToolbarConfig {
    /** Keep to one row, with a More button that shows the rest. Default: off, and the controls wrap. */
    readonly overflow?: boolean;
    /** Stay at the top of the window while the page is scrolled past the editor. `--rte-toolbar-top` moves where it stops. Default: off. */
    readonly sticky?: boolean;
}
```

### `createUi`

Function. Import it from `@rathkit/rte-ui`.

Builds the styled interface round an editor: the toolbar and the dialogs, on the headless layer.

```ts
export declare function createUi(editor: UiEditor, options: UiOptions): Ui;
```

### `messageCatalog`

Function. Import it from `@rathkit/rte-ui`.

Every word the styled interface can say for this editor, in English, by stable id: its own words, a key for each interface item in
every slot (and each choice in a select, each field and choice in a dialog), and each command that has a key, as the keyboard shortcuts
list names it. This is what a message pack is checked against, and a starting point for writing one. Items added later by a plugin are
not in it, so make the catalog from an editor that has all the plugins in use.

```ts
export declare function messageCatalog(editor: CatalogEditor): Record<string, Message>;
```

## `@rathkit/rte-ui/standard`

### `createStandardUi`

Function. Import it from `@rathkit/rte-ui/standard`.

Builds the styled interface with the standard editor's dialogs: link, image, table, special characters and the rest.

```ts
export declare function createStandardUi(editor: UiEditor, options: UiOptions): Ui;
```

## `@rathkit/rte-ui/element`

### `RteUiElement`

Class. Import it from `@rathkit/rte-ui/element`.

The `<rte-ui>` element: the styled interface round an `<rte-editor>`.

```ts
export declare class RteUiElement extends ElementBase {
    static observedAttributes: string[];
    private current;
    private extra;
    private bar;
    /** What attributes cannot say about the toolbar (see `UiToolbarConfig`); what it gives wins over `layout`, `sticky` and `overflow`. */
    get toolbarConfig(): UiToolbarConfig;
    set toolbarConfig(config: UiToolbarConfig);
    connectedCallback(): void;
    disconnectedCallback(): void;
    attributeChangedCallback(name: string): void;
    /** The interface, once it is built. */
    get ui(): Ui | undefined;
    /**
     * Everything about the look that attributes cannot say: icons, messages, tokens, classes. The `theme`, `scheme` and `density`
     * attributes win over the same names here.
     */
    get styleProvider(): StyleProvider;
    set styleProvider(style: StyleProvider);
    private readonly onReady;
    private look;
    private attach;
    private detach;
}
```

### `defineUi`

Function. Import it from `@rathkit/rte-ui/element`.

Registers <rte-ui>. Safe to call more than once, and does nothing where there is no `customElements` (a server).

```ts
export declare function defineUi(name?: string): void;
```

## `@rathkit/rte-ui/element/define`

Nothing is exported from here by name (a stylesheet or a module that defines elements when it is imported).
