// The address of an embed: what the model holds, what is drawn and what is written. Core checks it on every path, so a document set
// without the embeds plugin cannot put a frame of any address on a page.
import type { Embed } from "./model.ts";

/** The address as the browser reads it when it is `https` with no user name, no password and no port, otherwise undefined. */
export function httpsAddress(value: string | undefined): string | undefined {
  try {
    const url = new URL(value ?? "");
    return url.protocol === "https:" && !url.username && !url.password && !url.port && url.hostname ? url.href : undefined;
  } catch {
    return undefined;
  }
}

/** The shape as CSS: one of the three, whatever the document holds (a value it does not know is the default). */
export const embedShape = (ratio: unknown): string => (ratio === "4:3" ? "4 / 3" : ratio === "1:1" ? "1 / 1" : "16 / 9");

/** The frame's `style`: the width of the page and one of the three shapes. Written, and read back only in exactly this form. */
export const embedStyle = (ratio?: Embed["ratio"]): string => `width: 100%; aspect-ratio: ${embedShape(ratio)}; border: 0;`;
