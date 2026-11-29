// @rathkit/rte-server/clean: the clean-up an HTML value needs on the server before it is stored. A browser can send anything, so
// the value the editor submitted is read again here with the same reader and content policy the editor uses, and written back out.
import { contentPolicy, exportHtml, importHtml, type ContentOptions } from "@rathkit/rte-core";
import { sanitizeSvgDataUrl } from "@rathkit/rte-core/svg";

/** Options for `cleanHtml`. */
export interface CleanHtmlOptions {
  /** The content profile and choices, as given to the editor (`content` on `createEditor`). Default the `standard` profile. */
  readonly content?: ContentOptions;
  /** Keep SVG images, cleaned by the SVG cleaner. Default true, as with the `standard` editor; false drops them. */
  readonly svg?: boolean;
  /** Told about an option that cannot be used, about markup over the length limit, and about markup that could not be read. */
  readonly onWarning?: (message: string) => void;
}

/**
 * Cleans an HTML value: what the editor would keep if it loaded the value, written out as the editor writes it. Scripts, event
 * handlers, unsafe addresses, styles outside the profile and anything else the content policy drops are gone. Markup over the
 * profile's length limit, or that cannot be read, gives an empty document (`<p></p>`), and `onWarning` is told.
 */
export function cleanHtml(html: string, options: CleanHtmlOptions = {}): string {
  const warn = options.onWarning ?? (() => undefined);
  const policy = contentPolicy(options.content, warn);
  const doc = importHtml(html, {
    linkSchemes: policy.linkSchemes,
    styles: policy.styles,
    maxDataImageLength: policy.maxDataImageLength,
    maxDepth: policy.maxDepth,
    maxInputLength: policy.maxInputLength,
    ...(options.svg === false ? {} : { sanitizeSvg: (url: string) => sanitizeSvgDataUrl(url) }),
    onLimit: (info) => warn(`Markup of ${info.length} characters was not read: the limit is ${info.max}.`),
    onError: (error) => warn(`Markup could not be read: ${error instanceof Error ? error.message : String(error)}`),
  });
  return exportHtml(doc);
}
