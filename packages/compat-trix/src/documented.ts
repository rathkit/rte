// The names the Trix README documents (version 2.1.21 of the package, read 2026-12-19): the attributes and properties of the editor element and the toolbar,
// the editor object's methods, and the events. The table in index.ts has a row for each, and a test fails when the two differ.
export const documented = {
  version: "2.1.21",
  options: "input placeholder autofocus toolbar required disabled name aria-label aria-labelledby id class value validity willCreateInput render config.textAttributes config.blockAttributes config.toolbar config.toolbar.getDefaultHTML config.dompurify",
  methods: "getDocument getSelectedRange setSelectedRange moveCursorInDirection expandSelectionInDirection getClientRectAtPosition insertString insertHTML insertFile insertAttachment insertLineBreak deleteInDirection activateAttribute deactivateAttribute increaseNestingLevel decreaseNestingLevel undo redo recordUndoEntry loadJSON setCustomValidity",
  events: "trix-before-initialize trix-initialize trix-change trix-before-render trix-before-paste trix-paste trix-selection-change trix-focus trix-blur trix-file-accept trix-attachment-add trix-attachment-edit trix-attachment-remove trix-action-invoke",
};
