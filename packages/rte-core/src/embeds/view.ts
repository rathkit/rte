// What embeds need on the page: Load on the card swaps in the frame (or, with `live`, every card does at once), and Escape on a card
// gives the focus back to the editor. The frame is built here from the checked address only, with the attributes the export writes.
import type { Unsubscribe } from "../commands.ts";
import { embedStyle } from "../embed.ts";
import type { ViewHost } from "../plugin.ts";
import type { EmbedsOptions } from "./plugin.ts";
import { approveEmbed } from "./providers.ts";

export function embedsView(options: EmbedsOptions): (host: ViewHost) => Unsubscribe {
  return (host) => {
    const root = host.element as HTMLElement;
    const providers = options.providers ?? [];

    /** Puts the frame in the place of the card's words and button, if the card's address is still approved. */
    const load = (card: HTMLElement): void => {
      const src = approveEmbed(providers, card.getAttribute("data-rte-embed") ?? "")?.src;
      if (!src || card.querySelector("iframe")) return;
      const frame = document.createElement("iframe");
      frame.setAttribute("src", src);
      frame.setAttribute("title", card.getAttribute("aria-label") ?? "");
      frame.setAttribute("loading", "lazy");
      frame.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
      frame.setAttribute("sandbox", "allow-scripts allow-same-origin allow-presentation");
      frame.setAttribute("allow", "");
      frame.setAttribute("allowfullscreen", "");
      frame.style.cssText = embedStyle((card.style.aspectRatio.replace(" / ", ":") as "16:9" | "4:3" | "1:1" | "") || "16:9");
      card.querySelectorAll(":scope > :not(figcaption)").forEach((n) => n.remove());
      card.prepend(frame);
      card.style.cssText = "margin: 1em 0;";
      host.quiet();
    };
    const loadAll = (): void => { if (options.live) root.querySelectorAll<HTMLElement>("figure.rte-embed[data-rte-embed]").forEach(load); };

    host.listen(root, "click", (event: MouseEvent) => {
      const button = (event.target as Element | null)?.closest?.("[data-rte-load]");
      const card = button?.closest<HTMLElement>("figure.rte-embed");
      if (!card || !root.contains(card)) return;
      event.preventDefault();
      load(card);
    });
    // Keys from a card's button belong to the button, not to the editor behind it: Enter and Space load, Escape gives the focus back, Tab
    // moves on, and any other key does nothing (it must not edit the document at the place the caret was). Heard before the editor does.
    const onKey = (event: KeyboardEvent): void => {
      const card = (event.target as Element | null)?.closest?.<HTMLElement>("figure.rte-embed");
      if (!card || !root.contains(card) || event.key === "Tab") return;
      event.stopPropagation();
      if (event.key === "Escape") root.focus({ preventScroll: true });
      else if (event.key === "Enter" || event.key === " ") { event.preventDefault(); load(card); }
      else if (!(event.ctrlKey || event.metaKey) || event.key.length !== 1) event.preventDefault();
    };
    root.addEventListener("keydown", onKey, true);
    loadAll();
    const stop = host.onChange(loadAll);
    return () => { root.removeEventListener("keydown", onKey, true); stop(); };
  };
}
