// The names the Plate documentation lists for editor creation and the components (the pages for the core API, the Plate and content components, the editor methods, and the link and markdown
// guides, read 2026-12-19 through an index of those pages because the documentation site itself was returning server errors; no version is shown). The list is partial: only the editor creation
// options, the props of the Plate and content components, and the editor methods those pages show are included, not the plugin configuration of each feature. The editor's methods are written as
// tf.name (the transforms) and api.name (the queries). The table in index.ts has a row for each, and a test fails when the two differ.
export const documented = {
  version: "docs of 2026-12",
  options: "id editor plugins value autoSelect onReady maxLength navigationFeedback nodeId chunking selection shouldNormalizeEditor rootPlugin api decorate extendEditor handlers inject transformInitialValue normalizeInitialValue options override priority readOnly render shortcuts transforms useHooks primary renderElement renderLeaf onChange onValueChange onSelectionChange onNodeChange onTextChange suppressInstanceWarning autoFocusOnEditable disabled renderEditable renderChunk renderText renderPlaceholder placeholder scrollSelectionIntoView onDOMBeforeInput onKeyDown as disableDefaultStyles role style",
  methods: "tf.toggleMark tf.insertBreak tf.insertText tf.setValue tf.reset tf.insertNodes tf.insert.link api.isEmpty api.string api.block api.hasMark api.markdown.deserialize api.markdown.serialize",
  events: "onReady onChange onValueChange onSelectionChange",
};
