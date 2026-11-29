// Highlighting on the page. The colors are drawn with the browser's custom highlights (`CSS.highlights`): ranges over the text that is
// already there, styled by a stylesheet as `::highlight(rte-code-keyword)`. Nothing is added to the page, so the caret, typing, input
// methods, the mapping between page and document, and the HTML the editor saves are exactly as they are without it. A browser without
// custom highlights shows code plain.
import type { CodeBlock } from "../model.ts";
import type { Unsubscribe } from "../commands.ts";
import type { ViewHost } from "../plugin.ts";
import { KIND, type Highlighter } from "./tokenize.ts";

interface HighlightLike { add(range: Range): void; delete(range: Range): void; readonly size: number }
interface HighlightRegistry { get(name: string): HighlightLike | undefined; set(name: string, h: HighlightLike): void; delete(name: string): void }

/** The page part of the code plugin: highlights code blocks that have a language with `highlight`. */
export function highlightView(highlight: Highlighter) {
  return (host: ViewHost): Unsubscribe | void => {
    const registry = (globalThis as { CSS?: { highlights?: HighlightRegistry } }).CSS?.highlights;
    const Make = (globalThis as { Highlight?: new () => HighlightLike }).Highlight;
    if (!registry || !Make) return;
    const { ops, engine } = host;
    // Every editor on the page shares one highlight per kind; each keeps its own ranges so it can take back only those.
    let mine: { readonly name: string; readonly range: Range }[] = [];
    // The ranges drawn for a block, while its text node is the one they were made on.
    const drawn = new WeakMap<CodeBlock, { readonly node: Node; readonly ranges: { readonly name: string; readonly range: Range }[] }>();
    const shared = (name: string): HighlightLike => {
      let h = registry.get(name);
      if (!h) registry.set(name, (h = new Make()));
      return h;
    };
    const clear = (): void => {
      for (const { name, range } of mine) {
        const h = registry.get(name);
        h?.delete(range);
        if (h && h.size === 0) registry.delete(name);
      }
      mine = [];
    };
    const draw = (): void => {
      const doc = engine.document;
      const next: typeof mine = [];
      for (const path of ops.containerPaths(doc)) {
        const block = ops.kindAt(doc, path) === "pre" ? ops.getBlock(doc, path) : undefined;
        if (block?.type !== "pre" || !block.lang || block.text === "") continue;
        const at = host.domFromPos({ path, offset: 0 });
        const node = at && (at.node as Node).nodeType === 3 ? (at.node as Node) : undefined;
        if (!node || (node.nodeValue ?? "") !== block.text) continue;
        let hit = drawn.get(block);
        if (!hit || hit.node !== node) {
          const ranges: { name: string; range: Range }[] = [];
          let tokens: ReturnType<Highlighter> = [];
          try { tokens = highlight(block.text, block.lang); } catch { tokens = []; }
          for (const t of tokens) {
            if (!(t.from >= 0 && t.to > t.from && t.to <= block.text.length) || !KIND.test(t.kind)) continue;
            const range = document.createRange();
            range.setStart(node, t.from);
            range.setEnd(node, t.to);
            ranges.push({ name: `rte-code-${t.kind}`, range });
          }
          drawn.set(block, (hit = { node, ranges }));
        }
        next.push(...hit.ranges);
      }
      clear();
      for (const r of next) shared(r.name).add(r.range);
      mine = next;
    };
    draw();
    // After every change, not only edits: the editor may draw a block again without its text changing. A block whose text node is the
    // one already drawn on costs a lookup.
    const stop = host.onChange(draw);
    return () => { stop(); clear(); };
  };
}
