// The server renders the page, so Vite only builds the editor's script and style: two files with fixed names the page's template links to.
import { defineConfig } from "vite";

export default defineConfig({
  build: {
    outDir: "dist",
    rollupOptions: {
      input: "src/editor.js",
      output: { entryFileNames: "assets/editor.js", assetFileNames: "assets/editor[extname]" },
    },
  },
});
