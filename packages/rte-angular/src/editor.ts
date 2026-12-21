// The editing surface as a directive. It is written as the compiled form of an Angular directive (the "partial" declaration the Angular
// build of an app links), so this package needs no Angular compiler of its own. Options are read once when the editor starts, as the
// custom element reads them; the editor lives outside Angular's change detection and only what it reports is brought back in.
import * as i0 from "@angular/core";
import { ElementRef, EventEmitter, NgZone, PLATFORM_ID, inject, signal } from "@angular/core";
import type { Editor } from "@rathkit/rte-core/dom";
import type { Selection } from "@rathkit/rte-core";
import { createEditor, type StandardOptions } from "@rathkit/rte-core/standard";

/** The editor's options for this wrapper: those of `createEditor` without `element`, `html`, `readOnly` and `disabled`, which are props. */
export type RteOptions = Omit<StandardOptions, "element" | "html" | "readOnly" | "disabled">;

/** The editor as a component. */
export class RteEditor {
  /** The name screen readers announce for the editing surface. */
  label = "";
  /** The starting HTML. Later changes are ignored: call `setValue` to replace the document. */
  defaultValue = "";
  options: RteOptions = {};
  /** The editor once it exists, as a signal. */
  readonly editor = signal<Editor | undefined>(undefined);
  /** Emits the document's HTML after each edit. Not for a document the host set with `setValue`. */
  readonly change = new EventEmitter<string>();
  /** Emits the editor when it is ready. */
  readonly ready = new EventEmitter<Editor>();
  /** Emits the editor when it gains the focus. Not named `focus`: that is also a DOM event of the element, and a handler would run twice. */
  readonly rteFocus = new EventEmitter<Editor>();
  /** Emits the editor when it loses the focus. */
  readonly rteBlur = new EventEmitter<Editor>();
  /** Emits the selection when it moves or changes. */
  readonly rteSelection = new EventEmitter<Selection>();

  private readonly element = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
  private readonly zone = inject(NgZone);
  // Angular's server renderer has a document but not what an editor needs (no MutationObserver, no selection), and an editor on a server is
  // nothing anyone can use, so there it is made on the client only. The server sends the named surface, as the other wrappers do.
  private readonly onClient = inject(PLATFORM_ID) === "browser";
  private readOnlyNow = false;
  private disabledNow = false;
  private stop = (): void => undefined;

  get readOnly(): boolean { return this.readOnlyNow; }
  set readOnly(value: boolean) {
    this.readOnlyNow = !!value;
    this.editor()?.setReadOnly(this.readOnlyNow);
  }

  /** Read-only, and not focusable or in the tab order. A form control's disabled state sets it. */
  get disabled(): boolean { return this.disabledNow; }
  set disabled(value: boolean) {
    this.disabledNow = !!value;
    this.editor()?.setDisabled(this.disabledNow);
  }

  /** Replaces the document without reporting it as an edit. Before the editor exists it is the starting document. */
  setValue(html: string): void {
    const editor = this.editor();
    if (!editor) { this.defaultValue = html; return; }
    editor.setHtml(html);
  }

  ngOnInit(): void {
    if (!this.onClient) return;
    const made = this.zone.runOutsideAngular(() => createEditor({ ...this.options, element: this.element, html: this.defaultValue, readOnly: this.readOnlyNow, disabled: this.disabledNow }));
    const offs = [
      made.on("change", (html) => this.zone.run(() => this.change.emit(html))),
      made.on("focus", (e) => this.zone.run(() => this.rteFocus.emit(e))),
      made.on("blur", (e) => this.zone.run(() => this.rteBlur.emit(e))),
      made.on("selection", (selection) => this.zone.run(() => this.rteSelection.emit(selection))),
    ];
    this.stop = () => { for (const off of offs) off(); made.destroy(); };
    this.editor.set(made);
    this.ready.emit(made);
  }

  ngOnDestroy(): void {
    this.stop();
    this.editor.set(undefined);
  }

  // The types are what an Angular build reads from the .d.ts file to know this is a directive, and which inputs and outputs it has.
  static ɵfac: i0.ɵɵFactoryDeclaration<RteEditor, never> = i0.ɵɵngDeclareFactory({ minVersion: "12.0.0", version: "20.0.0", ngImport: i0, type: RteEditor, deps: [], target: i0.ɵɵFactoryTarget.Directive });
  static ɵdir: i0.ɵɵDirectiveDeclaration<RteEditor, "[rteEditor]", ["rteEditor"],
    { "label": { "alias": "label"; "required": true }; "defaultValue": { "alias": "defaultValue"; "required": false }; "options": { "alias": "options"; "required": false }; "readOnly": { "alias": "readOnly"; "required": false }; "disabled": { "alias": "disabled"; "required": false } },
    { "change": "change"; "ready": "ready"; "rteFocus": "rteFocus"; "rteBlur": "rteBlur"; "rteSelection": "rteSelection" }, never, never, true, never> = i0.ɵɵngDeclareDirective({
    minVersion: "17.1.0",
    version: "20.0.0",
    type: RteEditor,
    isStandalone: true,
    selector: "[rteEditor]",
    inputs: {
      label: { classPropertyName: "label", publicName: "label", isSignal: false, isRequired: true, transformFunction: null },
      defaultValue: { classPropertyName: "defaultValue", publicName: "defaultValue", isSignal: false, isRequired: false, transformFunction: null },
      options: { classPropertyName: "options", publicName: "options", isSignal: false, isRequired: false, transformFunction: null },
      readOnly: { classPropertyName: "readOnly", publicName: "readOnly", isSignal: false, isRequired: false, transformFunction: null },
      disabled: { classPropertyName: "disabled", publicName: "disabled", isSignal: false, isRequired: false, transformFunction: null },
    },
    outputs: { change: "change", ready: "ready", rteFocus: "rteFocus", rteBlur: "rteBlur", rteSelection: "rteSelection" },
    host: { attributes: { "data-rte-surface": "" }, properties: { "attr.aria-label": "label" } },
    exportAs: ["rteEditor"],
    ngImport: i0,
  });
}
