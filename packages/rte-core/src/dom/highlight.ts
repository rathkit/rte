// Draws stretches of the document with the browser's custom highlights (`CSS.highlights`): ranges over the text that is already
// there, styled by `::highlight(name)`. Nothing is added to the page. Every editor on a page shares one highlight per name and
// takes back only its own ranges. A browser without custom highlights draws nothing.
import type { Pos } from "../path.ts";

interface HighlightLike { priority: number; add(range: Range): void; delete(range: Range): void; readonly size: number }
interface Registry { get(name: string): HighlightLike | undefined; set(name: string, highlight: HighlightLike): void; delete(name: string): void }

export function createHighlights(rangeFor: (from: Pos, to: Pos) => Range | null) {
  const mine = new Map<string, Range[]>();
  const registry = (): Registry | undefined => (globalThis as { CSS?: { highlights?: Registry } }).CSS?.highlights;
  const remove = (name: string): void => {
    const highlight = registry()?.get(name);
    for (const range of mine.get(name) ?? []) highlight?.delete(range);
    mine.delete(name);
    if (highlight && highlight.size === 0) registry()?.delete(name);
  };
  return {
    set(name: string, spans: readonly { readonly from: Pos; readonly to: Pos }[], priority = 0): void {
      remove(name);
      const all = registry();
      const Make = (globalThis as { Highlight?: new () => HighlightLike }).Highlight;
      if (!all || !Make) return;
      const ranges = spans.flatMap(({ from, to }) => rangeFor(from, to) ?? []);
      if (ranges.length === 0) return;
      let highlight = all.get(name);
      if (!highlight) all.set(name, (highlight = new Make()));
      highlight.priority = priority;
      for (const range of ranges) highlight.add(range);
      mine.set(name, ranges);
    },
    clear(): void {
      for (const name of [...mine.keys()]) remove(name);
    },
  };
}
