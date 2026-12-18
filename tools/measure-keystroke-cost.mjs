// Measures what a keystroke costs as the document grows, for docs/MEASUREMENTS.md. Chromium, the headless demo (the editor with the
// standard plugins and no stylesheet of the interface), documents of 1,000 to 20,000 paragraphs of about 90 characters with a few marks and a
// link. For each size it prints the p95 of 20 operations in the middle of the document, each drawn and laid out before the clock stops, the
// best of 3 runs: a character typed, a character typed with a listener on `change`, Enter (undone after each), and, for the floor, the same
// character put into the text of the paragraph directly, with no editor in the way.
//   pnpm build && RTE_PLAYWRIGHT=tools/browser-checks/node_modules node tools/measure-keystroke-cost.mjs [sizes, comma separated]
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const { chromium } = createRequire(`${resolve(process.env.RTE_PLAYWRIGHT ?? "tools/browser-checks/node_modules")}/`)("playwright");
const sizes = (process.argv[2] ?? "1000,5000,10000,20000").split(",").map(Number);
const SAMPLES = 20;

const server = spawn(process.execPath, [`${root}tools/conformance/serve.mjs`], { stdio: ["ignore", "pipe", "inherit"] });
const port = await new Promise((resolve) => server.stdout.once("data", (d) => resolve(String(d).trim())));
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  await page.goto(`http://127.0.0.1:${port}/headless/demo/`);
  await page.waitForFunction("window.__demoReady===true");
  const run = (html, kind, count) => page.evaluate(([h, kind, count]) => {
    const editor = window.__demo.editor;
    editor.setHtml(h);
    editor.focus();
    const off = kind === "listener" ? editor.on("change", () => {}) : undefined;
    const el = document.getElementById("ed");
    const mid = Math.floor(el.children.length / 2);
    const sel = getSelection();
    const times = [];
    for (let i = 0; i < count; i++) {
      const block = el.children[mid];
      sel.setBaseAndExtent(block.firstChild, 3, block.firstChild, 3);
      el.getBoundingClientRect();
      const start = performance.now();
      if (kind === "text") block.firstChild.data = block.firstChild.data + "x";
      else el.dispatchEvent(new InputEvent("beforeinput", { inputType: kind === "enter" ? "insertParagraph" : "insertText", data: "x", bubbles: true, cancelable: true }));
      el.getBoundingClientRect();
      times.push(performance.now() - start);
      if (kind === "enter") editor.undo();
    }
    off?.();
    return times.sort((a, b) => a - b);
  }, [html, kind, count]);
  const p95 = async (html, kind) => {
    await run(html, kind, 5);
    let best = Infinity;
    for (let r = 0; r < 3; r++) { const t = await run(html, kind, SAMPLES); best = Math.min(best, t[Math.ceil(t.length * 0.95) - 1]); }
    return best;
  };
  console.log("paragraphs | type | type with a change listener | Enter | the browser alone (text of the paragraph changed)");
  for (const n of sizes) {
    const html = Array.from({ length: n }, (_, i) => `<p>Paragraph ${i} has <strong>bold words</strong>, some <em>emphasis</em> and a <a href="https://example.com/${i}">link</a> in about ninety characters.</p>`).join("");
    const row = [];
    for (const kind of ["type", "listener", "enter", "text"]) row.push((await p95(html, kind)).toFixed(1));
    console.log(`${n} | ${row.join(" | ")}`);
  }
} finally {
  await browser.close();
  server.kill();
}
