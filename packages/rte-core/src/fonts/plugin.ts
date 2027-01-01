// Font family and size from the host's lists (roadmap 2.1 and 2.7). The lists are the whole of what can be written: a value on loaded or
// pasted markup is kept only when it is in the list (a size is mapped to the nearest one), and a command takes only a listed value. The
// editor never writes a font the host did not list. It uses only what any plugin gets from the host.
import type { CommandDef } from "../commands.ts";
import type { EditorSnapshot } from "../engine.ts";
import type { Inline, Mark } from "../model.ts";
import type { Plugin } from "../plugin.ts";
import type { UiItem } from "../ui.ts";

/** One font family the host offers. */
export interface FontFamily {
  /** What the menu shows. */
  readonly label: string;
  /** The CSS `font-family` written: names and commas only (see `FAMILY_VALUE`), e.g. `Georgia, "Times New Roman", serif`. */
  readonly value: string;
}

/** One font size the host offers. */
export interface FontSize {
  /** What the menu shows. */
  readonly label: string;
  /** The CSS `font-size` written: a number and `px`, `pt`, `em`, `rem` or `%` (see `SIZE_VALUE`), e.g. `16px`. */
  readonly value: string;
}

/** The options of `fonts()`: the host's lists, in menu order. */
export interface FontsOptions {
  readonly families?: readonly FontFamily[];
  readonly sizes?: readonly FontSize[];
}

/** What a family value may be: letters, digits, spaces, commas, hyphens, underscores and quotes, so it can never carry other CSS. */
export const FAMILY_VALUE = /^[A-Za-z0-9 ,'"_-]{1,200}$/;
/** What a size value may be. */
export const SIZE_VALUE = /^\d{1,3}(?:\.\d{1,2})?(?:px|pt|em|rem|%)$/;

const UNIT_PX: Readonly<Record<string, number>> = { px: 1, pt: 4 / 3, em: 16, rem: 16, "%": 0.16 };
const KEYWORD_PX: Readonly<Record<string, number>> = { "xx-small": 9, "x-small": 10, small: 13, medium: 16, large: 18, "x-large": 24, "xx-large": 32 };

/** A size in pixels (an `em` or `rem` is 16 pixels, as a browser starts), or undefined when it is not one this reads. */
function pixels(raw: string): number | undefined {
  const value = raw.trim().toLowerCase();
  if (value in KEYWORD_PX) return KEYWORD_PX[value];
  const m = /^(\d{1,4}(?:\.\d{1,3})?)(px|pt|em|rem|%)$/.exec(value);
  return m ? Number(m[1]) * (UNIT_PX[m[2] as string] as number) : undefined;
}

/** The family names of a CSS list, lowercased and without quotes. */
const names = (list: string): string[] => list.split(",").map((n) => n.trim().replace(/^["']|["']$/g, "").trim().toLowerCase()).filter((n) => n !== "");

/** The fonts plugin: `font.family` and `font.size` commands, two menus, and the importer told which values to keep. See https://rathkit.com/docs/rte/guides/fonts/. */
export function fonts(options: FontsOptions = {}): Plugin {
  return {
    id: "rathkit.fonts",
    api: "1",
    setup(host) {
      const { ops } = host;
      const families: FontFamily[] = [];
      const sizes: (FontSize & { px: number })[] = [];
      const left = (what: string, value: unknown): void => host.editor.warn(`fonts: the ${what} ${JSON.stringify(value)} is not a plain value, or is listed twice; it is left out.`);
      for (const f of options.families ?? []) {
        if (typeof f?.value !== "string" || typeof f.label !== "string" || !FAMILY_VALUE.test(f.value) || families.some((g) => names(g.value)[0] === names(f.value)[0])) left("font family", f?.value);
        else families.push(f);
      }
      for (const s of options.sizes ?? []) {
        const px = typeof s?.value === "string" && SIZE_VALUE.test(s.value) ? pixels(s.value) : undefined;
        if (px === undefined || typeof s.label !== "string" || sizes.some((t) => t.value === s.value)) left("font size", s?.value);
        else sizes.push({ ...s, px });
      }

      /** The listed family a CSS list names: the first of its names that a listed family starts with. */
      const family = (raw: string): string | undefined => {
        for (const name of names(raw)) {
          const found = families.find((f) => names(f.value)[0] === name);
          if (found) return found.value;
        }
        return undefined;
      };
      /** The listed size: the same one, or the nearest in pixels. */
      const size = (raw: string): string | undefined => {
        const exact = sizes.find((s) => s.value === raw.trim().toLowerCase());
        if (exact) return exact.value;
        const px = pixels(raw);
        if (px === undefined || sizes.length === 0) return undefined;
        return sizes.reduce((best, s) => (Math.abs(s.px - px) < Math.abs(best.px - px) ? s : best)).value;
      };
      host.importOptions({ fontValue: (property, raw) => (property === "family" ? family(raw) : size(raw)) });

      /** The value of the font mark on the text at the caret (the one typed next) or on the first selected character, or "". */
      const valueAt = (snap: EditorSnapshot, type: "fontFamily" | "fontSize"): string => {
        const { selection } = snap;
        const collapsed = ops.isCollapsed(selection);
        if (collapsed && snap.storedMarks) return (snap.storedMarks.find((m) => m.type === type) as { value?: string } | undefined)?.value ?? "";
        const forward = selection.anchor.path.join(",") === selection.focus.path.join(",") ? selection.anchor.offset <= selection.focus.offset : true;
        const start = collapsed || forward ? selection.anchor : selection.focus;
        // The character before a caret, or the first character of a range.
        const offset = collapsed ? start.offset : start.offset + 1;
        let at = 0;
        for (const node of ops.getContent(snap.doc, start.path) as readonly Inline[]) {
          const length = node.type === "text" ? node.text.length : 1;
          if (node.type === "text" && offset > at && offset <= at + length) return (node.marks.find((m) => m.type === type) as { value?: string } | undefined)?.value ?? "";
          at += length;
        }
        return "";
      };

      const command = (name: string, label: string, type: "fontFamily" | "fontSize", allowed: (value: string) => boolean): void => {
        host.command({
          name, label,
          run: (ctx, given: string | undefined) => {
            const value = typeof given === "string" ? given : "";
            if (value !== "" && !allowed(value)) return false;
            if (!ops.isCollapsed(ctx.snapshot.selection)) return ctx.apply("font", (doc, sel) => (value === "" ? ops.removeMarks(doc, sel, [type]) : ops.setMark(doc, sel, { type, value })));
            const rest = (ctx.snapshot.storedMarks ?? caretMarks(ctx.snapshot)).filter((m) => m.type !== type);
            return ctx.setStoredMarks(value === "" ? rest : [...rest, { type, value }]);
          },
          state: (snap) => ({ value: valueAt(snap, type), active: valueAt(snap, type) !== "" }),
        } as CommandDef<string | undefined, string>);
      };
      /** The marks of the text before the caret. */
      const caretMarks = (snap: EditorSnapshot): readonly Mark[] => {
        const { offset, path } = snap.selection.focus;
        let at = 0;
        for (const node of ops.getContent(snap.doc, path) as readonly Inline[]) {
          const length = node.type === "text" ? node.text.length : 1;
          if (node.type === "text" && offset > at && offset <= at + length) return node.marks;
          at += length;
        }
        return [];
      };
      command("font.family", "Font family", "fontFamily", (v) => families.some((f) => f.value === v));
      command("font.size", "Font size", "fontSize", (v) => sizes.some((s) => s.value === v));

      const menu = (id: string, label: string, name: string, list: readonly { label: string; value: string }[], none: string, order: number): void => {
        if (list.length === 0) return;
        host.ui("toolbar.main", {
          kind: "menu", id, label, group: "text", order,
          items: [
            ...list.map((entry, i): UiItem => ({ kind: "toggle", id: `${id}-${i}`, command: name, arg: entry.value, label: entry.label })),
            { kind: "button", id: `${id}-none`, command: name, arg: "", label: none },
          ],
        });
      };
      menu("font-family", "Font", "font.family", families, "Default font", 9);
      menu("font-size", "Size", "font.size", sizes, "Default size", 10);
    },
  };
}
