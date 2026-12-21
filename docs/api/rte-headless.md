---
title: "@rathkit/rte-headless"
description: "How a toolbar, menu, dialog or announcement should behave for keyboard and assistive technology, with no markup or CSS of its own."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

`@rathkit/rte-headless` 0.7.0-beta.2

How a toolbar, menu, dialog or announcement should behave for keyboard and assistive technology, with no markup or CSS of its own.

## Example

This is the example in the package README, built and run as written by the checks in `docs/SUPPORT.md`.

```js
import { createEditor } from "@rathkit/rte-core/standard";
import { createToolbar } from "@rathkit/rte-headless";

const surface = document.createElement("div");
surface.setAttribute("aria-label", "Body");
document.body.append(surface);
const editor = createEditor({ element: surface, html: "<p>Hello</p>" });

// Draw the controls yourself and mark each with data-rte-item="<id>"; the toolbar makes them behave.
const bar = document.createElement("div");
const toolbar = createToolbar(editor, { label: "Formatting" });
for (const item of toolbar.items.filter((i) => i.kind === "button" || i.kind === "toggle")) {
  const button = document.createElement("button");
  button.setAttribute("data-rte-item", item.id);
  button.textContent = toolbar.state(item.id).label;
  bar.append(button);
}
document.body.prepend(bar);
toolbar.bind(bar);                            // roving focus, aria-pressed, focus kept in the editor
```

## `@rathkit/rte-headless`

### `Announcer`

Interface. Import it from `@rathkit/rte-headless`.

A live region that says messages to assistive technology.

```ts
export interface Announcer {
    /** Says a message to assistive technology. The same message twice in a row is said twice. */
    announce(message: string): void;
    /** The element, so a host can place it. It is visually hidden, but not removed from the accessibility tree. */
    readonly element: HTMLElement;
    destroy: Unsubscribe;
}
```

### `BindOptions`

Interface. Import it from `@rathkit/rte-headless`.

What binding a toolbar to a page takes: what to do for an item that opens something (a dialog, a menu, a panel) instead of running a command.

```ts
export interface BindOptions {
    /** Called for items that open something rather than run a command (a dialog, a menu, a panel), with the control that was pressed. */
    readonly onOpen?: (item: UiItem, control: HTMLElement) => void;
}
```

### `Dialog`

Interface. Import it from `@rathkit/rte-headless`.

A modal dialog's behavior: open and close it, whether it is open, and take its listeners away.

```ts
export interface Dialog {
    readonly isOpen: boolean;
    open(): void;
    close(result?: "submit" | "cancel"): void;
    destroy: Unsubscribe;
}
```

### `DialogOptions`

Interface. Import it from `@rathkit/rte-headless`.

What `createDialog` takes: the dialog element, what opened it (focus goes back there), the editor to return focus to, and what to do on close.

```ts
export interface DialogOptions {
    readonly dialog: HTMLElement;
    /** What opened it; focus returns here. If it is gone, focus goes to the editor. */
    readonly opener?: HTMLElement | null;
    readonly editor?: {
        focus(): void;
    };
    readonly onClose?: (result: "submit" | "cancel") => void;
    /** Called with a problem the helper carried on from, such as a dialog with no name (`missing-label`). Same shape as the editor's `onWarning`. Default: the console. */
    readonly onWarning?: (warning: Warning) => void;
}
```

### `Disclosure`

Interface. Import it from `@rathkit/rte-headless`.

The behavior of a trigger and the popup it opens: open, close, toggle, and whether it is open.

```ts
export interface Disclosure {
    readonly isOpen: boolean;
    open(): void;
    /** Closes it. By default the focus goes back to the trigger; pass false when the person has already moved on (a click elsewhere). */
    close(returnFocus?: boolean): void;
    toggle(): void;
    destroy: Unsubscribe;
}
```

### `DisclosureOptions`

Interface. Import it from `@rathkit/rte-headless`.

What `createDisclosure` takes: the trigger, the popup, what kind of popup it is (for `aria-haspopup`), and what to do when it
opens and closes.

```ts
export interface DisclosureOptions {
    readonly trigger: HTMLElement;
    readonly popup: HTMLElement;
    /** What the trigger opens, for `aria-haspopup`. Default `true` (a generic popup). */
    readonly kind?: "menu" | "dialog" | "listbox" | "true";
    readonly onToggle?: (open: boolean) => void;
}
```

### `ExternalStore`

Interface. Import it from `@rathkit/rte-headless`.

A source of values that can be subscribed to and read at any time: the shape React's `useSyncExternalStore` takes.

```ts
export interface ExternalStore<T> {
    subscribe(onChange: () => void): Unsubscribe;
    getSnapshot(): T;
}
```

### `FieldMessages`

Interface. Import it from `@rathkit/rte-headless`.

The words for what a field check finds wrong. `{label}` stands for the field's label.

```ts
export interface FieldMessages {
    readonly required?: string;
    readonly url?: string;
}
```

### `FormCheck`

Interface. Import it from `@rathkit/rte-headless`.

The result of checking a dialog's fields: whether every field is valid, and the values read.

```ts
export interface FormCheck {
    readonly ok: boolean;
    readonly values: Record<string, string | boolean>;
}
```

### `FormDialog`

Interface. Import it from `@rathkit/rte-headless`.

A dialog that asks for values, from `createFormDialog`.

```ts
export interface FormDialog extends Dialog {
    /**
     * Fills the fields and opens the dialog. `values` fills the fields it names (a checkbox from `true`); `choices` gives the choices of
     * a `choicesFrom` field, and a field that has none is hidden with its row (the element marked `data-rte-field="<name>"`).
     */
    open(values?: Readonly<Record<string, unknown>>, choices?: Readonly<Record<string, readonly FieldChoice[]>>): void;
    /** True while a submit that takes time is running. */
    readonly busy: boolean;
}
```

### `FormDialogOptions`

Interface. Import it from `@rathkit/rte-headless`.

What `createFormDialog` needs: the elements you drew, the fields, the words, and what a submit does.

```ts
export interface FormDialogOptions extends Omit<DialogOptions, "onClose"> {
    /** The form inside the dialog. Each field is an input, select or textarea with the field's `name`. */
    readonly form: HTMLFormElement;
    /** The fields, with labels in the interface's language (read at each submit, so a change of language is followed). */
    readonly fields: () => readonly Field[];
    /** Words for problems; `failed` is shown for the whole form when the submit handler says no and gives no words of its own. */
    readonly messages?: () => FieldMessages & {
        readonly failed?: string;
        readonly choose?: string;
    };
    /** The schemes a `url` field accepts: the editor's content policy (`content.linkSchemes`). */
    readonly schemes?: () => readonly string[] | undefined;
    /** Says a problem aloud. */
    readonly announce?: (message: string) => void;
    /** A check of all the values after each field's own, in the interface's language: return the problem to keep the dialog open. */
    readonly validate?: (values: Readonly<Record<string, string | boolean>>) => {
        readonly message: string;
        readonly field?: string;
    } | undefined;
    /** Runs what the dialog is for. May take time (an upload): the form is busy (`aria-busy`, submit buttons off) until it settles. */
    readonly onSubmit: (values: Readonly<Record<string, string | boolean>>) => SubmitResult | Promise<SubmitResult>;
    readonly onClose?: (result: "submit" | "cancel") => void;
}
```

### `HeadlessEditor`

Interface. Import it from `@rathkit/rte-headless`.

What the interaction rules need of an editor. The browser `Editor` fits as it is. A bare engine fits too, once it is given
somewhere to send the keyboard focus.

```ts
export interface HeadlessEditor {
    readonly commands: Engine["commands"];
    readonly keymap: Engine["keymap"];
    readonly ui: Engine["ui"];
    readonly snapshot: Engine["snapshot"];
    readonly subscribe: Engine["subscribe"];
    readonly select: Engine["select"];
    /** Puts the keyboard focus back in the editing surface. */
    focus(): void;
}
```

### `ItemState`

Interface. Import it from `@rathkit/rte-headless`.

What a toolbar item is at the moment: its id and kind, its label (always set), its icon, and whether it is enabled and on.

```ts
export interface ItemState {
    readonly id: string;
    readonly kind: UiItem["kind"];
    /** Always set: the item's own label, else the command's, else the item's id. A control without a name is a bug. */
    readonly label: string;
    readonly icon: string | undefined;
    /** Not available right now. The control stays focusable (`aria-disabled`), so people can find it. */
    readonly disabled: boolean;
    /** For toggles: on or off. Undefined for other kinds. */
    readonly pressed: boolean | undefined;
    /** For selects: the current value. */
    readonly value: unknown;
    /** The key that runs it, written for `aria-keyshortcuts`, if it has one. */
    readonly shortcut: string | undefined;
    /** The same key written for people ("Ctrl+B"), for a tooltip. */
    readonly shortcutLabel: string | undefined;
    /** `visible` said no: the control is not shown. */
    readonly hidden: boolean;
}
```

### `Menu`

Interface. Import it from `@rathkit/rte-headless`.

The behavior of a menu button and its list: open, close, toggle and whether it is open.

```ts
export interface Menu extends Pick<Disclosure, "isOpen" | "open" | "close" | "toggle"> {
    destroy: Unsubscribe;
}
```

### `MenuOptions`

Interface. Import it from `@rathkit/rte-headless`.

What `createMenu` takes: the trigger, the menu element, and what to do with the item that was chosen.

```ts
export interface MenuOptions {
    readonly trigger: HTMLElement;
    readonly menu: HTMLElement;
    /** Called with the item that was chosen. The menu closes and the focus returns to the trigger afterwards. */
    readonly onSelect: (item: HTMLElement) => void;
    /** Called when the menu has just opened and is showing, so it can be put where it fits on the screen. */
    readonly onOpen?: () => void;
}
```

### `Readable`

Interface. Import it from `@rathkit/rte-headless`.

The Svelte store contract: `subscribe(run)` calls `run` at once with the value, again on each change, and returns how to stop.

```ts
export interface Readable<T> {
    subscribe(run: (value: T) => void): Unsubscribe;
}
```

### `SubmitResult`

Type. Import it from `@rathkit/rte-headless`.

What a submit handler says: nothing (or true) closes the dialog; false or words keep it open with that problem shown for the whole form.

```ts
export type SubmitResult = void | boolean | string;
```

### `Toolbar`

Interface. Import it from `@rathkit/rte-headless`.

The behavior of a toolbar: the items now, the state of each, and the keys that move between them. It draws nothing.

```ts
export interface Toolbar {
    /** The items now, in display order: the top level, with the items of a menu inside it. The same array until the items change. */
    readonly items: readonly UiItem[];
    /** The state of one item. The same object until that item's state changes, so a framework can compare by identity. */
    state(id: string): ItemState | undefined;
    /** Runs the item's command: a button or toggle with its own argument; a select with the chosen value. False if it did nothing. */
    activate(id: string, value?: unknown): boolean;
    /** Brings bound controls up to date now. For an interface that has put controls away itself (`data-rte-over`) or back. */
    refresh(): void;
    /** Called, once per turn, when the items or the state of any of them change. */
    subscribe(callback: () => void): Unsubscribe;
    /** Makes the elements a person's own interface drew behave. Mark each with `data-rte-item="<id>"`. */
    bind(root: HTMLElement, options?: BindOptions): Unsubscribe;
    destroy(): void;
}
```

### `ToolbarConfig`

Interface. Import it from `@rathkit/rte-headless`.

Which items a toolbar has, and when each is shown.

```ts
export interface ToolbarConfig {
    /**
     * Which items, in what order and grouping, by id: groups separated by `|` in a string, or a list of lists. `*` stands for every
     * item not named, in its own groups. An id with no item is passed over, so a plugin can be left out without changing this.
     */
    readonly layout?: string | readonly (readonly string[])[];
    /** Asked for each item as the editor changes; false hides it. */
    readonly visible?: (item: ItemState, snapshot: HeadlessEditor["snapshot"]) => boolean;
}
```

### `ToolbarOptions`

Interface. Import it from `@rathkit/rte-headless`.

What `createToolbar` takes: the slot to read items from (the main toolbar by default), a name for assistive technology, and
which items to show and when.

```ts
export interface ToolbarOptions extends ToolbarConfig {
    /** The place to read items from. Default: the main toolbar. */
    readonly slot?: string;
    /** Names the toolbar for assistive technology. Required in practice: a toolbar without a name is announced as just "toolbar". */
    readonly label?: string;
    readonly orientation?: "horizontal" | "vertical";
}
```

### `Tooltip`

Interface. Import it from `@rathkit/rte-headless`.

The behavior of a tooltip over a set of controls: which control's tip is showing, hide it, and take its listeners away.

```ts
export interface Tooltip {
    /** The control whose tip is showing. */
    readonly shown: HTMLElement | undefined;
    hide(): void;
    destroy: Unsubscribe;
}
```

### `TooltipOptions`

Interface. Import it from `@rathkit/rte-headless`.

What `createTooltip` takes: the container whose controls have tips, and the tooltip's element.

```ts
export interface TooltipOptions {
    /** Events are listened for here, so controls added later work without more setup. */
    readonly container: HTMLElement;
    /** The tooltip's element. It is hidden and shown, and its text is set; the caller puts it in the page. */
    readonly popup: HTMLElement;
    /** Milliseconds the pointer must rest on a control before the tip shows. Default 500. Keyboard focus shows it at once. */
    readonly delay?: number;
    /** Milliseconds the tip stays when the pointer leaves, so it can be moved onto the tip. Default 150. */
    readonly grace?: number;
    /** Called with the control and the shown popup, to position it. */
    readonly onShow?: (target: HTMLElement, popup: HTMLElement) => void;
}
```

### `checkFields`

Function. Import it from `@rathkit/rte-headless`.

Checks a dialog's form against the fields an item asked for. Each field that is missing or wrong gets `aria-invalid` and is tied to
its message by `aria-describedby`; put an element marked `data-rte-error="<field name>"` where the message should appear. The first
bad field takes the focus, and the messages are announced when an announcer is given. In `messages`, `{label}` stands for the field's label.
A `url` field must use one of `schemes` (default: http, https, mailto, tel), or none (a relative address or `#place`); an address that
starts with `www.` gets `https://` in front. A field hidden with its row (`[hidden]`), and a choice that `fills` another field, give no value.

```ts
export declare function checkFields(form: HTMLElement, fields: readonly Field[], messages?: FieldMessages, announce?: (message: string) => void, schemes?: readonly string[]): FormCheck;
```

### `commandStore`

Function. Import it from `@rathkit/rte-headless`.

A command's state: enabled, active, value. The same object until it changes.

```ts
export declare function commandStore(editor: HeadlessEditor, command: string): ExternalStore<CommandState>;
```

### `createAnnouncer`

Function. Import it from `@rathkit/rte-headless`.

Makes a live region, visually hidden but still announced, in `parent` (the page body by default).

```ts
export declare function createAnnouncer(parent?: HTMLElement): Announcer;
```

### `createDialog`

Function. Import it from `@rathkit/rte-headless`.

Makes a modal dialog behave: focus moves in and stays in, Escape closes it, and focus goes back to what opened it.

```ts
export declare function createDialog(options: DialogOptions): Dialog;
```

### `createDisclosure`

Function. Import it from `@rathkit/rte-headless`.

Makes a trigger and a popup behave as a disclosure: `aria-expanded` follows, Escape and a click elsewhere close it, and focus goes back.

```ts
export declare function createDisclosure(options: DisclosureOptions): Disclosure;
```

### `createFormDialog`

Function. Import it from `@rathkit/rte-headless`.

A dialog that asks for values: the one behavior every dialog of the interface shares, for the styled interface and for a custom one.
On top of `createDialog` (focus in and back, Tab kept inside, Escape cancels) it makes Enter submit from any field but a textarea
(there Ctrl+Enter or Cmd+Enter does) and never while an input method is composing; checks each field, then `validate`, then runs
`onSubmit`, and closes only when that succeeds, so a refusal is shown, not lost; shows a problem for the whole form in the element
marked `data-rte-error=""`; and keeps the form busy while a submit that takes time runs.

```ts
export declare function createFormDialog(options: FormDialogOptions): FormDialog;
```

### `createMenu`

Function. Import it from `@rathkit/rte-headless`.

Makes a menu button and its list behave as a menu: arrow keys move through the items, type-ahead finds one, Escape closes it.

```ts
export declare function createMenu(options: MenuOptions): Menu;
```

### `createToolbar`

Function. Import it from `@rathkit/rte-headless`.

Reads the items of a slot from an editor and keeps their state: the order, the label, and whether each is enabled and on. `bind`
makes the elements a page drew behave as a toolbar, with one tab stop and arrow keys between items.

```ts
export declare function createToolbar(editor: HeadlessEditor, options?: ToolbarOptions): Toolbar;
```

### `createTooltip`

Function. Import it from `@rathkit/rte-headless`.

Makes the tooltip of every control in a container show on hover and on keyboard focus, and hide on Escape.

```ts
export declare function createTooltip(options: TooltipOptions): Tooltip;
```

### `selectStore`

Function. Import it from `@rathkit/rte-headless`.

One value worked out from the state, such as the document's word count. Only changes in that value wake the subscriber. The snapshot is
remembered per editor state, so asking twice between changes costs nothing and returns the same value.

```ts
export declare function selectStore<T>(editor: HeadlessEditor, selector: (snapshot: EditorSnapshot) => T, equals?: (a: T, b: T) => boolean): ExternalStore<T>;
```

### `snapshotStore`

Function. Import it from `@rathkit/rte-headless`.

The whole editor state. A new object after every change to the document, selection, focus or read-only state.

```ts
export declare function snapshotStore(editor: HeadlessEditor): ExternalStore<EditorSnapshot>;
```

### `toReadable`

Function. Import it from `@rathkit/rte-headless`.

Wraps an external store as a store with the `subscribe(run)` contract Svelte uses, which runs `run` at once and when the value changes.

```ts
export declare function toReadable<T>(store: ExternalStore<T>): Readable<T>;
```
