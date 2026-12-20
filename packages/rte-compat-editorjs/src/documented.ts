// The names the Editor.js documentation lists (the configuration page, the API pages and the base-concepts pages, read 2026-12-19; the pages show output examples of version 2.8.1 and no
// documented version): the configuration options, the editor's methods and the API modules' methods written as module.name, and the callbacks. The settings inside each tool's own entry
// are listed as tools (the entry's class, config, inline toolbar, shortcut, toolbox and tunes belong to the tool). The table in index.ts has a row for each, and a test fails when the two differ.
export const documented = {
  version: "2.8",
  options: "holder holderId tools data placeholder autofocus readOnly logLevel defaultBlock inlineToolbar tunes i18n onReady onChange",
  methods: "save destroy isReady clear render focus blocks.clear blocks.render blocks.delete blocks.swap blocks.move blocks.getById blocks.getBlockByIndex blocks.getCurrentBlockIndex blocks.getBlocksCount blocks.stretchBlock blocks.insert blocks.insertNewBlock blocks.update blocks.composeBlockData blocks.getBlockByElement caret.setToFirstBlock caret.setToLastBlock caret.setToPreviousBlock caret.setToNextBlock caret.setToBlock caret.focus selection.findParentTag selection.expandToTag selection.save selection.restore selection.setFakeBackground selection.removeFakeBackground toolbar.open toolbar.close sanitizer.clean listeners.on listeners.off saver.save readOnly.toggle tooltip.show tooltip.hide tooltip.onHover i18n.t",
  events: "onReady onChange",
};
