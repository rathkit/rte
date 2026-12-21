---
title: "@rathkit/rte-angular"
description: "The editor for Angular: a directive, signals and an Angular forms value accessor over the headless layer, with no editor or accessibility logic of its own."
---

<!-- Written by tools/api-reference.mjs from the built packages and the repository's docs. Do not edit: change the doc comment or the page it comes from, then run `node tools/api-reference.mjs --update`. -->

`@rathkit/rte-angular` 0.7.0-beta.2

The editor for Angular: a directive, signals and an Angular forms value accessor over the headless layer, with no editor or accessibility logic of its own.

## Entry points

| Import | Names |
| --- | --- |
| `@rathkit/rte-angular` | 5 |
| `@rathkit/rte-angular/forms` | 1 |

## Example

This is the example in the package README, built and run as written by the checks in `docs/SUPPORT.md`.

```ts
import { Component, signal } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { RteEditor, commandState } from "@rathkit/rte-angular";
import type { Editor } from "@rathkit/rte-core/dom";

@Component({
  selector: "app-root",
  imports: [RteEditor],
  template: `
    <button [attr.aria-pressed]="bold().active" (click)="editor()?.commands.run('format.bold')">Bold</button>
    <div rteEditor label="Body" defaultValue="<p>Hello</p>" (ready)="editor.set($event)" (change)="log($event)"></div>
  `,
})
export class App {
  protected readonly editor = signal<Editor | undefined>(undefined);
  protected readonly bold = commandState(this.editor, "format.bold");
  protected log(html: string): void { console.log(html); }
}

bootstrapApplication(App);
```

## `@rathkit/rte-angular`

### `RteEditor`

Class. Import it from `@rathkit/rte-angular`.

The editor as a component.

```ts
export declare class RteEditor {
    /** The name screen readers announce for the editing surface. */
    label: string;
    /** The starting HTML. Later changes are ignored: call `setValue` to replace the document. */
    defaultValue: string;
    options: RteOptions;
    /** The editor once it exists, as a signal. */
    readonly editor: i0.WritableSignal<Editor | undefined>;
    /** Emits the document's HTML after each edit. Not for a document the host set with `setValue`. */
    readonly change: EventEmitter<string>;
    /** Emits the editor when it is ready. */
    readonly ready: EventEmitter<Editor>;
    /** Emits the editor when it gains the focus. Not named `focus`: that is also a DOM event of the element, and a handler would run twice. */
    readonly rteFocus: EventEmitter<Editor>;
    /** Emits the editor when it loses the focus. */
    readonly rteBlur: EventEmitter<Editor>;
    /** Emits the selection when it moves or changes. */
    readonly rteSelection: EventEmitter<Selection>;
    private readonly element;
    private readonly zone;
    private readonly onClient;
    private readOnlyNow;
    private disabledNow;
    private stop;
    get readOnly(): boolean;
    set readOnly(value: boolean);
    /** Read-only, and not focusable or in the tab order. A form control's disabled state sets it. */
    get disabled(): boolean;
    set disabled(value: boolean);
    /** Replaces the document without reporting it as an edit. Before the editor exists it is the starting document. */
    setValue(html: string): void;
    ngOnInit(): void;
    ngOnDestroy(): void;
    static ɵfac: i0.ɵɵFactoryDeclaration<RteEditor, never>;
    static ɵdir: i0.ɵɵDirectiveDeclaration<RteEditor, "[rteEditor]", ["rteEditor"], {
        "label": {
            "alias": "label";
            "required": true;
        };
        "defaultValue": {
            "alias": "defaultValue";
            "required": false;
        };
        "options": {
            "alias": "options";
            "required": false;
        };
        "readOnly": {
            "alias": "readOnly";
            "required": false;
        };
        "disabled": {
            "alias": "disabled";
            "required": false;
        };
    }, {
        "change": "change";
        "ready": "ready";
        "rteFocus": "rteFocus";
        "rteBlur": "rteBlur";
        "rteSelection": "rteSelection";
    }, never, never, true, never>;
}
```

### `RteOptions`

Type. Import it from `@rathkit/rte-angular`.

The editor's options for this wrapper: those of `createEditor` without `element`, `html`, `readOnly` and `disabled`, which are props.

```ts
export type RteOptions = Omit<StandardOptions, "element" | "html" | "readOnly" | "disabled">;
```

### `commandState`

Function. Import it from `@rathkit/rte-angular`.

One command's state: whether it can run, whether it is on, its value. Off and disabled until the editor exists.

```ts
export declare function commandState(editor: Signal<HeadlessEditor | undefined>, name: string): Signal<CommandState>;
```

### `selected`

Function. Import it from `@rathkit/rte-angular`.

One value worked out from the editor state. The signal changes, and anything reading it re-runs, only when that value changes.

```ts
export declare function selected<T>(editor: Signal<HeadlessEditor | undefined>, selector: (snapshot: EditorSnapshot) => T, equals?: (a: T, b: T) => boolean): Signal<T | undefined>;
```

### `storeSignal`

Function. Import it from `@rathkit/rte-angular`.

Follows a store with a signal. The editor is a signal that fills in later; the result follows whichever editor is current.

```ts
export declare function storeSignal<T>(editor: Signal<HeadlessEditor | undefined>, make: (editor: HeadlessEditor) => ExternalStore<T>, empty: T): Signal<T>;
```

## `@rathkit/rte-angular/forms`

### `RteValueAccessor`

Class. Import it from `@rathkit/rte-angular/forms`.

Connects an `rte-editor` to Angular forms, so `ngModel` and reactive forms read and write its HTML.

```ts
export declare class RteValueAccessor {
    private readonly host;
    private changed;
    private touched;
    constructor();
    writeValue(value: string | null): void;
    registerOnChange(fn: (html: string) => void): void;
    registerOnTouched(fn: () => void): void;
    setDisabledState(disabled: boolean): void;
    onTouched(): void;
    static ɵfac: i0.ɵɵFactoryDeclaration<RteValueAccessor, never>;
    static ɵdir: i0.ɵɵDirectiveDeclaration<RteValueAccessor, "[rteEditor][formControlName],[rteEditor][formControl],[rteEditor][ngModel]", never, {}, {}, never, never, true, never>;
}
```
