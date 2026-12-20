// The names the Lexical documentation lists (read 2026-12-19; no version is shown on the pages, and the page for the editor class and part of the core module
// reference could not be read, so the editor's methods are the ones its concept pages and the module summary name): the arguments of createEditor and the composer,
// the props the plugin components take that have a counterpart or a guide, the editor's methods, and the editor's listeners. The table in index.ts has a row for each,
// and a test fails when the two differ.
export const documented = {
  version: "docs of 2026-12",
  options: "namespace nodes onError onWarn theme editable editorState $initialEditorState html dom disableEvents parentEditor placeholder aria-placeholder defaultSelection onChange ignoreHistoryMergeTagChange ignoreSelectionChange maxLength charset matchers newTab",
  methods: "update read getEditorState setEditorState parseEditorState toJSON registerUpdateListener registerTextContentListener registerMutationListener registerEditableListener registerDecoratorListener registerRootListener registerCommand registerNodeTransform dispatchCommand focus blur setEditable isEditable getRootElement setRootElement getElementByKey getDecorators getKey hasNode hasNodes isComposing $getRoot $getSelection $getEditor $createParagraphNode $createTextNode $generateHtmlFromNodes createCommand buildEditorFromExtensions registerLexicalTextEntity",
  events: "update textContent editable",
};
