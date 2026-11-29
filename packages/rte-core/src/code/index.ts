// @rathkit/rte-core/code: code blocks with a language, a language picker, Tab to indent, a copy command, and highlighting on the page.
import type { Plugin } from "../plugin.ts";
import { codeEngine, type CodeOptions } from "./plugin.ts";
import { highlightView } from "./view.ts";

export { CODE_ID, CODE_LANG, DEFAULT_LANGUAGES, indentCode, setCodeLanguage, type CodeLanguage, type CodeOptions } from "./plugin.ts";
export { highlightHtml, tokenize, type CodeToken, type Highlighter } from "./tokenize.ts";

/**
 * The code blocks plugin. With `highlight` (the built-in `tokenize`, or the host's own), code blocks that have a language are colored on
 * the page; the document and the HTML it saves never carry the colors. (`./plugin.ts` is the same without the page part.)
 */
export const codeBlocks = (options: CodeOptions = {}): Plugin => ({
  ...codeEngine(options),
  ...(options.highlight ? { view: highlightView(options.highlight) } : {}),
});
