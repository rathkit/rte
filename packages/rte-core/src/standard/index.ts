// @rathkit/rte-core/standard: the editor with the free standard plugins already in it (lists, tables, find, typed shortcuts, footnotes, word-processor lists, SVG
// images, the image policy). This is the one to use unless you want to pick the parts yourself.
import { autoformat, type AutoformatOptions } from "../autoformat/plugin.ts";
import { Editor, type EditorOptions } from "../dom/view.ts";
import { find } from "../find/plugin.ts";
import { footnotes, type FootnotesOptions } from "../footnotes/plugin.ts";
import { images, type ImagesOptions } from "../images/index.ts";
import { linking, type LinkingOptions } from "../linking/plugin.ts";
import { lists, type ListsOptions } from "../lists/plugin.ts";
import { mode, type Mode } from "../modes/plugin.ts";
import type { Plugin } from "../plugin.ts";
import { svg } from "../svg/plugin.ts";
import { tables, type TablesOptions } from "../tables/index.ts";
import { word } from "../word/plugin.ts";

/** Which standard plugins to use, and how. */
export interface StandardPluginOptions extends ImagesOptions {
  /**
   * For a field that is not a whole document: `inline` text with line breaks, a `single-line`, or `plain` text. Lists, tables,
   * footnotes and images are then left out, whatever their options say. See https://rathkit.com/docs/rte/guides/editing-modes/.
   */
  readonly mode?: Mode;
  /** Options for lists, or `false` to leave lists out. */
  readonly lists?: ListsOptions | false;
  /** Options for the typed shortcuts (headings, quotes, bold and the rest, links), or `false` to leave them out. */
  readonly autoformat?: AutoformatOptions | false;
  /** `false` to leave find and replace out. */
  readonly find?: false;
  /** Options for tables, or `false` to leave tables out. */
  readonly tables?: TablesOptions | false;
  /** Options for footnotes, or `false` to leave them out. */
  readonly footnotes?: FootnotesOptions | false;
  /** Options for anchors, heading ids, opening links and pasting an address over text, or `false` to leave them out. */
  readonly linking?: LinkingOptions | false;
  /** More plugins, added after the standard ones. */
  readonly plugins?: readonly Plugin[];
}

/** What `createEditor` takes: the editor's options without `plugins`, plus the switches of the standard plugins and the image policy. */
export interface StandardOptions extends Omit<EditorOptions, "plugins">, StandardPluginOptions {}

/** The standard plugins, for hosts that build their own editor but want the usual parts. */
export function standardPlugins(options: StandardPluginOptions = {}): Plugin[] {
  const { upload, uploadImage, maxInlineImageBytes, maxImageFileBytes, onImageRejected, lazyImages, fluidImages, requireAlt } = options;
  const plain = options.mode === "plain";
  if (options.mode) {
    return [
      mode(options.mode),
      ...(options.find === false ? [] : [find()]),
      // The block shortcuts would eat what was typed: there are no blocks to make.
      ...(plain || options.autoformat === false ? [] : [autoformat({ ...options.autoformat, blocks: false })]),
      ...(plain || options.linking === false ? [] : [linking(options.linking)]),
      word(),
      ...(options.plugins ?? []),
    ];
  }
  return [
    ...(options.lists === false ? [] : [lists(options.lists)]),
    ...(options.tables === false ? [] : [tables(options.tables)]),
    ...(options.find === false ? [] : [find()]),
    ...(options.autoformat === false ? [] : [autoformat(options.autoformat)]),
    ...(options.footnotes === false ? [] : [footnotes(options.footnotes)]),
    ...(options.linking === false ? [] : [linking(options.linking)]),
    word(),
    svg(),
    images({
      ...(upload ? { upload } : {}),
      ...(uploadImage ? { uploadImage } : {}),
      ...(maxInlineImageBytes !== undefined ? { maxInlineImageBytes } : {}),
      ...(maxImageFileBytes !== undefined ? { maxImageFileBytes } : {}),
      ...(onImageRejected ? { onImageRejected } : {}),
      ...(lazyImages ? { lazyImages } : {}),
      ...(fluidImages ? { fluidImages } : {}),
      ...(requireAlt ? { requireAlt } : {}),
    }),
    ...(options.plugins ?? []),
  ];
}

/**
 * Makes the standard editor in an element: lists, tables, find, typed shortcuts, footnotes, links and images, with the options
 * given. Markdown and the other opt-in plugins are added through `plugins`.
 */
export function createEditor(options: StandardOptions): Editor {
  const { mode: _mode, lists: _lists, tables: _tables, find: _find, autoformat: _autoformat, footnotes: _footnotes, linking: _linking, plugins: _plugins, upload: _up, uploadImage: _u, maxInlineImageBytes: _m, maxImageFileBytes: _f, onImageRejected: _r, lazyImages: _l, fluidImages: _fl, requireAlt: _ra, ...editorOptions } = options;
  void [_mode, _lists, _tables, _find, _autoformat, _footnotes, _linking, _plugins, _u, _m, _f, _r, _l, _fl, _ra];
  return new Editor({ ...editorOptions, plugins: standardPlugins(options) });
}
