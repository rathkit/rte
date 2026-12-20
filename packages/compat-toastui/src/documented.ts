// The names the Toast UI Editor 3.2.2 documentation lists (the editor class and viewer class API pages and the guides for starting, the toolbar, plugins and custom blocks, read 2026-12-19; the
// guides for the custom renderer, autolinks, languages, the viewer and widgets were not read): the constructor options, the editor's instance methods, and the events and the hook name. The
// table in index.ts has a row for each, and a test fails when the two differ.
export const documented = {
  version: "3.2.2",
  options: "el height minHeight initialValue previewStyle previewHighlight initialEditType events hooks language useCommandShortcut usageStatistics toolbarItems hideModeSwitch plugins extendedAutolinks placeholder linkAttributes customHTMLRenderer customMarkdownRenderer referenceDefinition customHTMLSanitizer frontMatter widgetRules theme autofocus",
  methods: "destroy insertToolbarItem removeToolbarItem addCommand addHook addWidget blur changeMode changePreviewStyle convertPosToMatchEditorMode deleteSelection exec focus getCurrentPreviewStyle getEditorElements getHeight getHTML getMarkdown getMinHeight getRangeInfoOfNode getScrollTop getSelectedText getSelection hide insertText isMarkdownMode isViewer isWysiwygMode moveCursorToEnd moveCursorToStart removeHook replaceSelection replaceWithWidget reset setHeight setHTML setMarkdown setMinHeight setPlaceholder setScrollTop setSelection show",
  events: "load change caretChange focus blur keydown keyup beforePreviewRender beforeConvertWysiwygToMarkdown",
};
