// Interface items as data. A plugin or the editor says "there is a button for this command in this place"; a user interface
// (the styled one, a custom one, or none) reads the items and draws them however it likes. Items never hold markup, CSS or
// state: whether a button is pressed or disabled always comes from the command it points at. EXPERIMENTAL.
import type { Unsubscribe } from "./commands.ts";
import type { EditorSnapshot } from "./engine.ts";

/** The name of an icon. What it looks like is up to whoever draws it. */
export type IconName = string;


/** One choice of a `choice` field. */
export interface FieldChoice { readonly value: string; readonly label: string }

/**
 * One value a dialog asks for. A `url` field is checked against the editor's link schemes before the command runs; `textarea` is
 * text on several lines (Enter makes a new line there, Ctrl+Enter or Cmd+Enter submits).
 */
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

/** What a dialog's own check found wrong: the words in English, a message id that translates them, and the field they are about, if one. */
export interface DialogProblem {
  readonly message: string;
  readonly key?: string;
  readonly field?: string;
}

interface Placement {
  readonly id: string;
  /** Items in the same group sit together; groups keep the order they first appear in. */
  readonly group?: string;
  /** Lower first, within the group. */
  readonly order?: number;
}

/**
 * An item a plugin or the editor puts in a slot for a user interface to draw: a button, a toggle, a menu and the like. It names a
 * command and holds no markup.
 */
export type UiItem =
  | (Placement & { readonly kind: "button"; readonly command: string; readonly arg?: unknown; readonly icon?: IconName; readonly label?: string; readonly swatch?: string })
  /** Like a button, but it shows whether the command is active (`aria-pressed`). */
  | (Placement & { readonly kind: "toggle"; readonly command: string; readonly arg?: unknown; readonly icon?: IconName; readonly label?: string; readonly swatch?: string })
  | (Placement & { readonly kind: "menu"; readonly label: string; readonly icon?: IconName; readonly items: readonly UiItem[] })
  /** Choose one of several values; each runs the command with its value as the argument. */
  | (Placement & { readonly kind: "select"; readonly command: string; readonly label: string; readonly options: readonly { readonly value: unknown; readonly label: string }[] })
  /** Opens a dialog that collects fields and then runs the command with them as the argument. */
  | (Placement & {
    readonly kind: "dialog"; readonly command: string; readonly label: string; readonly icon?: IconName; readonly fields: readonly Field[];
    /**
     * A check of the values as a whole, after each field's own (required, address): return what is wrong and the dialog stays open and
     * shows it; return nothing and the command runs. Given the editor's state now, so it can look at the document.
     */
    readonly validate?: (values: Readonly<Record<string, string | boolean>>, snapshot: EditorSnapshot) => DialogProblem | undefined;
    /** The English words `validate` can say, by message id (`item.<id>.<name>`), so a translation can be checked for them. */
    readonly messages?: Readonly<Record<string, string>>;
  })
  /** A place for a plugin's own interface; each user interface supplies a renderer for the panel name. */
  | (Placement & { readonly kind: "panel"; readonly name: string; readonly label: string; readonly icon?: IconName })
  | (Placement & { readonly kind: "separator" });

/** The name of a place an interface reads items from, such as the main toolbar. */
export type UiSlot = string;

/** The places items can go. Others may be used; these are the ones the editor itself reads. */
export const SLOTS = { toolbar: "toolbar.main", floating: "toolbar.floating", context: "menu.context", slash: "menu.slash", status: "statusbar" } as const;

/** The interface items of an editor by slot: add and remove them, read a slot, and watch for changes. */
export class UiRegistry {
  private readonly slots = new Map<UiSlot, { items: UiItem[]; sorted: readonly UiItem[] }>();
  private readonly listeners = new Map<UiSlot, Set<() => void>>();

  /** Adds an item to a slot. Returns a function that removes it. An id must be unique within its slot. */
  add(slot: UiSlot, item: UiItem): Unsubscribe {
    const entry = this.slots.get(slot) ?? { items: [], sorted: [] };
    if (entry.items.some((i) => i.id === item.id)) throw new Error(`The slot ${slot} already has an item ${item.id}.`);
    entry.items.push(item);
    this.slots.set(slot, entry);
    this.changed(slot);
    return () => {
      const at = entry.items.indexOf(item);
      if (at === -1) return;
      entry.items.splice(at, 1);
      this.changed(slot);
    };
  }

  /** Takes an item out of a slot, whoever added it. Returns a function that puts it back where it was. */
  remove(slot: UiSlot, id: string): Unsubscribe {
    const entry = this.slots.get(slot);
    const at = entry?.items.findIndex((i) => i.id === id) ?? -1;
    if (!entry || at === -1) return () => undefined;
    const [item] = entry.items.splice(at, 1) as [UiItem];
    this.changed(slot);
    return () => {
      if (entry.items.some((i) => i.id === id)) return;
      entry.items.splice(at, 0, item);
      this.changed(slot);
    };
  }

  /** The items of a slot in display order: by group (in order of first appearance), then by `order`, then as added. */
  items(slot: UiSlot): readonly UiItem[] {
    return this.slots.get(slot)?.sorted ?? [];
  }

  slotNames(): readonly UiSlot[] {
    return [...this.slots.keys()];
  }

  /** Calls back when the items of a slot change. */
  subscribe(slot: UiSlot, callback: () => void): Unsubscribe {
    const set = this.listeners.get(slot) ?? new Set();
    set.add(callback);
    this.listeners.set(slot, set);
    return () => set.delete(callback);
  }

  private changed(slot: UiSlot): void {
    const entry = this.slots.get(slot) as { items: UiItem[]; sorted: readonly UiItem[] };
    const groups: string[] = [];
    for (const item of entry.items) if (!groups.includes(item.group ?? "")) groups.push(item.group ?? "");
    entry.sorted = entry.items
      .map((item, index) => ({ item, index }))
      .sort((a, b) => groups.indexOf(a.item.group ?? "") - groups.indexOf(b.item.group ?? "") || (a.item.order ?? 0) - (b.item.order ?? 0) || a.index - b.index)
      .map((x) => x.item);
    for (const callback of [...(this.listeners.get(slot) ?? [])]) callback();
  }
}
