// Measures what the stylesheet costs while typing, for docs/MEASUREMENTS.md. Chromium, the interface demo (the real toolbar, status line
// and base.css), documents of 100 to 10,000 paragraphs. For each size it prints the p95 of 20 keystrokes in the middle (each drawn and laid
// out before the clock stops) three ways: with no base.css, with base.css as it is, and with base.css plus the rule it once had
// (`:is(td, th) > p + p`), which looks at a paragraph's neighbor and made every keystroke restyle the whole document. It also prints the
// style recalculations and layouts Chromium counted (Performance.getMetrics) for those keystrokes and for ten moves of the selection
// (what the toolbar and status line react to).
//   pnpm build && RTE_PLAYWRIGHT=tools/browser-checks/node_modules node tools/measure-style-cost.mjs [sizes, comma separated]
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const { chromium } = createRequire(`${resolve(process.env.RTE_PLAYWRIGHT ?? "tools/browser-checks/node_modules")}/`)("playwright");
const sizes = (process.argv[2] ?? "100,1000,3000,10000").split(",").map(Number);
const SAMPLES = 20;

const server = spawn(process.execPath, [`${root}tools/conformance/serve.mjs`], { stdio: ["ignore", "pipe", "inherit"] });
const port = await new Promise((resolve) => server.stdout.once("data", (d) => resolve(String(d).trim())));
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Performance.enable");
  await page.goto(`http://127.0.0.1:${port}/ui/demo/`);
  await page.waitForFunction("window.__uiReady===true");
  const counters = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
  const counted = async (run) => {
    const before = await counters();
    const result = await run();
    const after = await counters();
    return { result, recalcs: after.RecalcStyleCount - before.RecalcStyleCount, layouts: after.LayoutCount - before.LayoutCount, recalcMs: (after.RecalcStyleDuration - before.RecalcStyleDuration) * 1000 };
  };
  const keystrokes = (mid) => page.evaluate(([n, middle]) => {
    const el = window.__one.editor.element;
    const sel = getSelection();
    const times = [];
    for (let i = 0; i < n; i++) {
      sel.setBaseAndExtent(el.children[middle].firstChild, 3, el.children[middle].firstChild, 3);
      el.getBoundingClientRect();
      const start = performance.now();
      el.dispatchEvent(new InputEvent("beforeinput", { inputType: "insertText", data: "x", bubbles: true, cancelable: true }));
      el.getBoundingClientRect();
      times.push(performance.now() - start);
    }
    return times.sort((a, b) => a - b);
  }, [SAMPLES, mid]);
  const selectionMoves = (mid) => page.evaluate((middle) => {
    const el = window.__one.editor.element;
    const sel = getSelection();
    for (let i = 0; i < 10; i++) {
      sel.setBaseAndExtent(el.children[middle + i].firstChild, 2, el.children[middle + i].firstChild, 8);
      document.dispatchEvent(new Event("selectionchange"));
      el.getBoundingClientRect();
    }
  }, mid);
  // base.css on or off, and the old rule added or taken away again.
  const sheet = (on) => page.evaluate((d) => { for (const s of document.styleSheets) if (s.href?.endsWith("/base.css")) s.disabled = d; }, !on);
  const oldRule = (on) => page.evaluate((add) => {
    const base = [...document.styleSheets].find((s) => s.href?.endsWith("/base.css"));
    const text = '[data-rte-part="content"] :is(td, th) > p + p';
    const at = [...base.cssRules].findIndex((r) => r.selectorText === text);
    if (add && at < 0) base.insertRule(`${text} { margin-top: 0.5em; }`, base.cssRules.length);
    if (!add && at >= 0) base.deleteRule(at);
  }, on);
  const p95 = (xs) => xs[Math.ceil(xs.length * 0.95) - 1];
  console.log(`style cost in Chromium ${browser.version()}: p95 of ${SAMPLES} keystrokes in the middle of the document (ms), then, for those keystrokes, style recalculations / layouts / recalculation time (ms)`);
  console.log("| paragraphs | no base.css | base.css | base.css with the old `p + p` rule | recalcs / layouts / ms, now | recalcs / layouts / ms, old rule | 10 selection moves: recalcs / layouts / ms, now |");
  console.log("| --- | --- | --- | --- | --- | --- | --- |");
  for (const n of sizes) {
    await page.evaluate((count) => {
      const { editor } = window.__one;
      editor.setHtml(Array.from({ length: count }, (_, i) => `<p>Paragraph ${i} has <strong>bold words</strong>, some <em>emphasis</em> and a <a href="https://example.com/${i}">link</a> in about ninety characters.</p>`).join(""));
      editor.focus();
    }, n);
    const mid = Math.floor(n / 2);
    const run = async (label, setup) => {
      await setup();
      await keystrokes(mid);
      const c = await counted(() => keystrokes(mid));
      return { p95: p95(c.result), recalcs: c.recalcs, layouts: c.layouts, recalcMs: c.recalcMs, label };
    };
    const off = await run("off", async () => { await oldRule(false); await sheet(false); });
    const now = await run("now", async () => { await sheet(true); await oldRule(false); });
    const moves = await counted(() => selectionMoves(mid));
    const old = await run("old", async () => { await sheet(true); await oldRule(true); });
    await oldRule(false);
    const f = (r) => `${r.recalcs} / ${r.layouts} / ${r.recalcMs.toFixed(1)}`;
    console.log(`| ${n.toLocaleString("en-US")} | ${off.p95.toFixed(1)} | ${now.p95.toFixed(1)} | ${old.p95.toFixed(1)} | ${f(now)} | ${f(old)} | ${f(moves)} |`);
  }
} finally {
  await browser.close();
  server.kill();
}
