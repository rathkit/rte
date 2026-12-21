// Lets pasted and loaded content carry SVG images, after they are cleaned. Without this plugin SVG images are refused.
import type { Plugin } from "../plugin.ts";
import { sanitizeSvgDataUrl } from "./svg.ts";

/**
 * The SVG plugin: cleans SVG images of everything that can run script or load files, and lets content carry them once cleaned. It
 * is in the standard editor.
 */
export function svg(): Plugin {
  return {
    id: "rathkit.svg",
    api: "1",
    setup(host) {
      host.importOptions({ sanitizeSvg: sanitizeSvgDataUrl });
    },
  };
}
