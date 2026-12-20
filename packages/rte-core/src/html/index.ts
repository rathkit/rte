// @rathkit/rte-core/html: the reader the editor loads HTML with, on its own. It builds a tree of elements and text with no DOM, so
// a script or a server can look at markup the way the editor does (what is in it, before the content policy decides what stays).
export { parseHtml, DEFAULT_MAX_DEPTH, type HElement, type HNode, type HText } from "./parse.ts";
