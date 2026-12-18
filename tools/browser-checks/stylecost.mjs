// What the stylesheet costs while typing, in the interface demo (the real base.css, the real toolbar and status line) with 3,000
// paragraphs. A rule that looks at a block's neighbors makes Chromium restyle every block for one keystroke (docs/MEASUREMENTS.md),
// so the keystroke with base.css on must stay within 3 times the same keystroke with base.css off. The style recalculations and
// layouts of a keystroke and of a toolbar update are counted (Chromium's own counters) and printed.

const PARAGRAPHS = 3000;
const SAMPLES = 20;

export async function styleCostChecks({ engines, open, check }) {
  for (const [name, type] of engines) {
    if (name !== "chromium") continue;
    const { browser, context, page, errors } = await open(type, { viewport: { width: 1200, height: 800 } }, "", "ui");
    const cdp = await context.newCDPSession(page);
    await cdp.send("Performance.enable");
    const counters = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
    await page.evaluate((n) => {
      const { editor } = window.__one;
      editor.setHtml(Array.from({ length: n }, (_, i) => `<p>Paragraph ${i} has <strong>bold words</strong>, some <em>emphasis</em> and a <a href="https://example.com/${i}">link</a> in about ninety characters.</p>`).join(""));
      editor.focus();
    }, PARAGRAPHS);
    // One keystroke in the middle of the document, as the browser would send it, drawn and laid out before the clock stops.
    const keystrokes = (count) => page.evaluate(([n, mid]) => {
      const el = window.__one.editor.element;
      const blocks = [...el.querySelectorAll(":scope > *, :scope > [data-rte-group] > *")].filter((n) => !n.hasAttribute("data-rte-group"));
      const sel = getSelection();
      const times = [];
      for (let i = 0; i < n; i++) {
        sel.setBaseAndExtent(blocks[mid].firstChild, 3, blocks[mid].firstChild, 3);
        el.getBoundingClientRect();
        const start = performance.now();
        el.dispatchEvent(new InputEvent("beforeinput", { inputType: "insertText", data: "x", bubbles: true, cancelable: true }));
        el.getBoundingClientRect();
        times.push(performance.now() - start);
      }
      return times.sort((a, b) => a - b);
    }, [count, PARAGRAPHS / 2]);
    const p95 = (xs) => xs[Math.ceil(xs.length * 0.95) - 1];
    const sheets = (disabled) => page.evaluate((d) => { for (const s of document.styleSheets) if (s.href?.endsWith("/base.css")) s.disabled = d; }, disabled);
    await keystrokes(5);
    const withCss = p95(await keystrokes(SAMPLES));
    await sheets(true);
    await keystrokes(5);
    const without = p95(await keystrokes(SAMPLES));
    await sheets(false);
    check(`${name} style: a keystroke in ${PARAGRAPHS} paragraphs with base.css costs at most 3 times the same keystroke without it`, withCss <= 3 * without + 1, { withCss: +withCss.toFixed(2), without: +without.toFixed(2) });
    // Counts per keystroke and per toolbar update (a command that changes the selection's formatting state), printed for the record.
    const delta = async (run) => {
      const before = await counters();
      await run();
      const after = await counters();
      return { recalcs: after.RecalcStyleCount - before.RecalcStyleCount, layouts: after.LayoutCount - before.LayoutCount, recalcMs: +((after.RecalcStyleDuration - before.RecalcStyleDuration) * 1000).toFixed(2), layoutMs: +((after.LayoutDuration - before.LayoutDuration) * 1000).toFixed(2) };
    };
    const perKey = await delta(() => keystrokes(SAMPLES));
    const perToolbar = await delta(() => page.evaluate((mid) => {
      const { editor } = window.__one;
      const el = editor.element;
      const blocks = [...el.querySelectorAll(":scope > *, :scope > [data-rte-group] > *")].filter((n) => !n.hasAttribute("data-rte-group"));
      const sel = getSelection();
      for (let i = 0; i < 10; i++) {
        sel.setBaseAndExtent(blocks[mid + i].firstChild, 2, blocks[mid + i].firstChild, 8);
        document.dispatchEvent(new Event("selectionchange"));
        el.getBoundingClientRect();
      }
    }, PARAGRAPHS / 2));
    console.log(`style cost, ${PARAGRAPHS} paragraphs: keystroke p95 ${withCss.toFixed(1)} ms with base.css, ${without.toFixed(1)} ms without; ${SAMPLES} keystrokes: ${JSON.stringify(perKey)}; 10 selection moves (toolbar updates): ${JSON.stringify(perToolbar)}`);
    check(`${name} no page errors (style cost)`, errors.length === 0, errors);
    await browser.close();
  }
}
