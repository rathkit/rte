// Hooks that let a plugin decide how editing works inside the containers it owns (list items, definition entries, table cells), and react to
// typed text. EXPERIMENTAL, like the rest of the plugin API. The editor works without any of them: see the defaults in edit.ts.
import type { Block, Doc, Inline, Mark } from "./model.ts";
import type { EditResult, Pos, Selection } from "./path.ts";

/** The kinds of container a plugin can own. Paragraphs, headings and code blocks belong to the editor itself. */
export type ContainerKind = "li" | "dt" | "dd" | "cell";

/** What a plugin does inside a kind of container it owns: Enter, Backspace at the start, and paste. */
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

/** The behaviors in force for the kinds of container that have one (list item, definition entry, table cell); a kind with none uses the default. */
export type Behaviors = Partial<Record<ContainerKind, ContainerBehavior>>;

/**
 * What a trigger returns to take over. `storedMarks` are the marks for the next text typed at the caret: `[]` for plain text, so that
 * text typed after a conversion does not continue the formatting it made.
 */
export type TriggerResult = EditResult & { readonly storedMarks?: readonly Mark[] };

/** Runs when text is typed, before it is inserted. Return a result to take over (the typed text is then not inserted). */
export type TextTrigger = (doc: Doc, sel: Selection, typed: string) => TriggerResult | undefined;
