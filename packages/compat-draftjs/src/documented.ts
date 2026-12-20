// The names the Draft.js API reference lists (pages cite 0.10 and 0.11, read 2026-12-19): the editor component's props, the component's methods, and the
// functions and methods of the state, content, selection, rich-text, modifier and conversion modules, written as Module.name. The table in index.ts has a
// row for each, and a test fails when the two differ.
const of = (module: string, names: string): string => words(names).map((n) => `${module}.${n}`).join(" ");
const words = (list: string): string[] => list.split(/\s+/).filter(Boolean);

export const documented = {
  version: "0.11",
  options: "editorState onChange placeholder textAlignment textDirectionality blockRendererFn blockRenderMap blockStyleFn customStyleMap customStyleFn autoCapitalize autoComplete autoCorrect readOnly spellCheck stripPastedStyles tabIndex editorKey handleReturn handleKeyCommand handleBeforeInput handlePastedText handlePastedFiles handleDroppedFiles handleDrop keyBindingFn onFocus onBlur",
  methods: [
    "focus blur convertFromRaw convertToRaw convertFromHTML getDefaultKeyBinding CompositeDecorator",
    of("EditorState", "createEmpty createWithContent create push undo redo acceptSelection forceSelection moveSelectionToEnd moveFocusToEnd setInlineStyleOverride set getCurrentContent getSelection getCurrentInlineStyle getBlockTree getAllowUndo getDecorator getDirectionMap mustForceSelection isInCompositionMode getInlineStyleOverride getLastChangeType getNativelyRenderedContent getRedoStack getUndoStack"),
    of("RichUtils", "currentBlockContainsLink getCurrentBlockType handleKeyCommand insertSoftNewline onBackspace onDelete onTab toggleBlockType toggleCode toggleInlineStyle toggleLink tryToRemoveBlockStyle"),
    of("Modifier", "replaceText insertText moveText replaceWithFragment removeRange splitBlock applyInlineStyle removeInlineStyle setBlockType setBlockData mergeBlockData applyEntity"),
    of("ContentState", "createFromText createFromBlockArray getEntityMap getBlockMap getSelectionBefore getSelectionAfter getBlockForKey getKeyBefore getKeyAfter getBlockBefore getBlockAfter getBlocksAsArray getFirstBlock getLastBlock getPlainText getLastCreatedEntityKey hasText createEntity getEntity mergeEntityData replaceEntityData addEntity"),
    of("SelectionState", "createEmpty getStartKey getStartOffset getEndKey getEndOffset getAnchorKey getAnchorOffset getFocusKey getFocusOffset getIsBackward getHasFocus isCollapsed hasEdgeWithin serialize"),
  ].join(" "),
  events: "onChange onFocus onBlur",
};
