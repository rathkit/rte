<script setup>
import { ref, shallowRef } from "vue";
import { RteEditor, useCommand } from "@rathkit/rte-vue";

const editor = shallowRef();
const html = ref("<p>Start here</p>");
// The command's state follows the selection: `active` when the text at the caret is bold.
const bold = useCommand(editor, "format.bold");
</script>

<template>
  <main>
    <h1>Rathkit RTE</h1>
    <button type="button" :aria-pressed="bold.active" :disabled="!bold.enabled" @click="editor?.commands.run('format.bold')">Bold</button>
    <!-- default-value is read once; later, call editor.setHtml. change gets the HTML after each edit. -->
    <RteEditor label="Body" :default-value="html" @ready="(e) => (editor = e)" @change="(value) => (html = value)" />
    <h2>The HTML</h2>
    <output id="html">{{ html }}</output>
  </main>
</template>
