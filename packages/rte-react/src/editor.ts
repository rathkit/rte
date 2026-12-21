// The editing surface. The editor is built when the surface appears and torn down when it goes; options are read once, as the custom
// element reads them, because rebuilding an editor under someone who is typing is never what they meant.
import { createElement, useEffect, useRef, useState } from "react";
import type { Editor } from "@rathkit/rte-core/dom";
import type { Selection } from "@rathkit/rte-core";
import { createEditor, type StandardOptions } from "@rathkit/rte-core/standard";

/** The editor's options for this wrapper: those of `createEditor` without `element`, `html`, `readOnly` and `disabled`, which are props. */
export type RteOptions = Omit<StandardOptions, "element" | "html" | "readOnly" | "disabled">;

/**
 * What the `RteEditor` component takes: the editor's options, the starting HTML, whether it is read-only or disabled, a label, and
 * the callbacks.
 */
export interface RteEditorProps extends RteOptions {
  /** The starting HTML. Later changes to this prop are ignored: call `editor.setHtml` to replace the document. */
  defaultValue?: string;
  /** No edits; the editor can still be focused, selected in and copied from. Live. */
  readOnly?: boolean;
  /** Read-only, and not focusable or in the tab order. Live. */
  disabled?: boolean;
  /** The name screen readers announce for the editing surface. Required: an unnamed editor is an accessibility fault. */
  label: string;
  className?: string;
  /** Called with the HTML after each change that alters it. */
  onChange?: (html: string) => void;
  /** Called once the editor exists, with the editor to run commands on and subscribe to. */
  onReady?: (editor: Editor) => void;
  /** Called when the editor gains the focus. */
  onFocus?: (editor: Editor) => void;
  /** Called when the editor loses the focus. */
  onBlur?: (editor: Editor) => void;
  /** Called when the selection moves or changes. */
  onSelection?: (selection: Selection) => void;
}

/** The hook behind `RteEditor`, for those who draw their own surface: give `ref` to one element. */
export function useRteEditor(props: Omit<RteEditorProps, "label" | "className">): { ref: (element: HTMLElement | null) => void; editor: Editor | undefined } {
  const [element, ref] = useState<HTMLElement | null>(null);
  const [editor, setEditor] = useState<Editor | undefined>(undefined);
  const latest = useRef(props);
  latest.current = props;
  // Built in an effect so that React's development double-run (build, tear down, build) is harmless.
  useEffect(() => {
    if (!element) return;
    const { defaultValue, readOnly, disabled, onChange: _c, onReady: _r, onFocus: _f, onBlur: _b, onSelection: _s, ...options } = latest.current;
    const made = createEditor({ ...(options as RteOptions), element, html: defaultValue ?? "", readOnly: readOnly ?? false, disabled: disabled ?? false });
    const offs = [
      made.on("change", (html) => latest.current.onChange?.(html)),
      made.on("focus", (e) => latest.current.onFocus?.(e)),
      made.on("blur", (e) => latest.current.onBlur?.(e)),
      made.on("selection", (selection) => latest.current.onSelection?.(selection)),
    ];
    const stop = (): void => { for (const off of offs) off(); };
    setEditor(made);
    latest.current.onReady?.(made);
    return () => {
      stop();
      made.destroy();
      setEditor(undefined);
    };
  }, [element]);
  useEffect(() => { editor?.setReadOnly(props.readOnly ?? false); }, [editor, props.readOnly]);
  useEffect(() => { editor?.setDisabled(props.disabled ?? false); }, [editor, props.disabled]);
  return { ref, editor };
}

/** The editing surface as a component. */
export function RteEditor(props: RteEditorProps): unknown {
  const { label, className, ...rest } = props;
  const { ref } = useRteEditor(rest);
  return createElement("div", { ref, "aria-label": label, className, "data-rte-surface": "" });
}
