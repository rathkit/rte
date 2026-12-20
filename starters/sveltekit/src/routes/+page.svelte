<script>
  import { rteEditor } from "@rathkit/rte-svelte";
  import "../styles.css";

  let html = $state("<p>Start here</p>");
</script>

<main>
  <h1>Rathkit RTE</h1>
  <!-- The surface is plain markup, so the server renders it as it is; the action makes the editor in the browser only. -->
  <div aria-label="Body" use:rteEditor={{ html: "<p>Start here</p>", onChange: (value) => (html = value) }}></div>
  <h2>The HTML</h2>
  <output id="html">{html}</output>
</main>
