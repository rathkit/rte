// @rathkit/rte-core/embeds: a page or a video from an approved provider, in a frame. Closed by default; see docs/EMBEDS.md.
import type { Plugin } from "../plugin.ts";
import { embedsEngine, type EmbedInsert, type EmbedsOptions } from "./plugin.ts";
import { embedsView } from "./view.ts";

export type { EmbedInsert, EmbedsOptions };
export { EMBEDS_ID } from "./plugin.ts";

/** The embeds plugin, with the card's Load button and the frame on the page. (`./plugin.ts` is the same without them.) */
export const embeds = (options: EmbedsOptions = {}): Plugin => ({ ...embedsEngine(options), view: embedsView(options) });
