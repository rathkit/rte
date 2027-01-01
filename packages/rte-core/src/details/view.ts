// What sections need on the page. A click on a summary's text puts the caret there (the browser would open or close the section); a
// click on its marker opens or closes it through the editor, as one undo step. When the browser opens a section by itself (its own find
// in page does), the document follows. When the caret lands in the content of a closed section (find and replace, undo), the section is
// shown while the caret is in it, without changing the document.
import type { Unsubscribe } from "../commands.ts";
import type { ViewHost } from "../plugin.ts";
import { sectionAt } from "./plugin.ts";

export function detailsView(host: ViewHost): Unsubscribe {
  const root = host.element as HTMLElement;
  const { engine, ops } = host;
  /** Sections shown only because the caret is inside them. */
  const peeked = new Set<HTMLDetailsElement>();
  const pathOf = (details: HTMLDetailsElement): number[] | undefined => {
    const summary = details.querySelector(":scope > summary");
    const pos = summary && host.posFromDom(summary, 0);
    return pos ? pos.path.slice(0, -1) : undefined;
  };

  /** The summary a press is on, and whether it is on its marker: what lies before the text (on the right in right-to-left text). */
  const hit = (event: MouseEvent): { summary: Element; onMarker: boolean } | undefined => {
    const summary = (event.target as Element | null)?.closest?.("summary");
    if (!summary || !root.contains(summary) || engine.readOnly) return undefined;
    const range = document.createRange();
    range.selectNodeContents(summary);
    const box = summary.getBoundingClientRect();
    const first = range.getClientRects()[0];
    const rtl = getComputedStyle(summary).direction === "rtl";
    const size = parseFloat(getComputedStyle(summary).fontSize) * 1.25;
    const onMarker = rtl ? event.clientX > (first && first.width > 0 ? first.right : box.right - size) : event.clientX < (first && first.width > 0 ? first.left : box.left + size);
    return { summary, onMarker };
  };
  /** While a press on a summary's text is under way. */
  let pressed = false;
  const refocus = (): void => { if (document.activeElement !== root && root.contains(document.activeElement)) root.focus({ preventScroll: true }); };
  // A press on the marker neither moves the caret nor takes the focus from the editor.
  host.listen(root, "mousedown", (event: MouseEvent) => {
    const at = hit(event);
    pressed = !!at && !at.onMarker;
    if (!at?.onMarker) return;
    event.preventDefault();
    if (document.activeElement !== root) root.focus({ preventScroll: true });
  });
  host.listen(root, "click", (event: MouseEvent) => {
    const at = hit(event);
    if (!at) return;
    event.preventDefault();
    const path = at.onMarker ? pathOf(at.summary.parentElement as HTMLDetailsElement) : undefined;
    if (path) engine.commands.run("details.toggle", { path });
  });
  // A summary can take the focus itself; the focus stays on the editor, so keys keep reaching it when the summary is drawn again. During
  // a press it goes back when the press is over: taken back at once, Chromium and WebKit leave the caret where it was before.
  host.listen(root, "focusin", (event: FocusEvent) => {
    const target = event.target as Element;
    if (!pressed && target !== root && target.tagName === "SUMMARY") refocus();
  });
  host.listen(document, "mouseup", () => { if (pressed) { pressed = false; refocus(); } });

  // The browser opened or closed a section (its find in page, say): the document follows, unless the section is only being shown.
  // `toggle` does not bubble, so it is heard on the way down.
  const onToggle = (event: Event): void => {
    const details = event.target;
    if (!(details instanceof HTMLDetailsElement) || !root.contains(details) || peeked.has(details) || engine.readOnly) return;
    const path = pathOf(details);
    const block = path && ops.getBlock(engine.document, path);
    if (path && block?.type === "quote" && block.details && (block.details === "open") !== details.open) engine.commands.run("details.toggle", { path, open: details.open });
  };
  root.addEventListener("toggle", onToggle, true);

  const stop = host.onChange(() => {
    const doc = engine.document;
    const shown = new Set<HTMLDetailsElement>();
    // Every closed section round the caret's content is shown.
    let path = engine.selection.focus.path;
    for (let at = sectionAt(ops, doc, path); at; at = sectionAt(ops, doc, at.path)) {
      if (at.section.details === "closed" && !(at.index === 0 && path.length === at.path.length + 1)) {
        const dom = host.domFromPos({ path: [...at.path, 0], offset: 0 });
        const node = dom?.node as Node | undefined;
        const details = (node instanceof Element ? node : node?.parentElement)?.closest("details");
        if (details) shown.add(details);
      }
      path = at.path;
    }
    for (const details of peeked) {
      if (shown.has(details)) continue;
      peeked.delete(details);
      if (details.isConnected && details.open) { details.open = false; host.quiet(); }
    }
    for (const details of shown) {
      if (details.open) continue;
      peeked.add(details);
      details.open = true;
      host.quiet();
    }
  });
  return () => { stop(); root.removeEventListener("toggle", onToggle, true); };
}
