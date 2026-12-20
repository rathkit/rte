<script>
  import { rteEditor, command } from "@rathkit/rte-svelte";

  let editor = $state();
  let html = $state("<p>Start here</p>");
  // The command's state is a store that follows the selection: `active` when the text at the caret is bold.
  const bold = $derived(editor && command(editor, "format.bold"));
</script>

<main>
  <h1>Rathkit RTE</h1>
  <button type="button" aria-pressed={$bold?.active} disabled={!$bold?.enabled} onclick={() => editor.commands.run("format.bold")}>Bold</button>
  <!-- html is read once; later, call editor.setHtml. onChange gets the HTML after each edit. -->
  <div aria-label="Body" use:rteEditor={{ html, onReady: (e) => (editor = e), onChange: (value) => (html = value) }}></div>
  <h2>The HTML</h2>
  <output id="html">{html}</output>
</main>
