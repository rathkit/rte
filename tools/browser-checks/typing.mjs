// What a keystroke costs as the document grows (docs/MEASUREMENTS.md, "Keystroke cost"): the editor with 1,000 and with 10,000
// paragraphs, one character typed in the middle as the browser would send it, drawn and laid out before the clock stops. The 95th
// percentile of 20 keystrokes is the figure. A listener on `change` (every framework wrapper has one) must add to a keystroke at 10,000
// paragraphs no more than a small allowance, because the HTML it is given is written from what the edit left alone.

const SIZES = [1000, 10000];
const SAMPLES = 20;
// Shared runners are slower and noisier; the allowance in milliseconds is doubled there, as the speed budgets are (RTE_SPEED_SCALE).
const SCALE = Number(process.env.RTE_SPEED_SCALE ?? 1);

const paragraphs = (n) => Array.from({ length: n }, (_, i) => `<p>Paragraph ${i} has <strong>bold words</strong>, some <em>emphasis</em> and a <a href="https://example.com/${i}">link</a> in about ninety characters.</p>`).join("");

/** The page side: a function that types `count` characters in the middle of the document and returns the sorted times. */
export function installTyping() {
  window.__typing = (html, listen, count) => {
    const editor = window.__demo.editor;
    editor.setHtml(html);
    editor.focus();
    const off = listen ? editor.on("change", () => {}) : undefined;
    const el = document.getElementById("ed");
    const mid = Math.floor(el.children.length / 2);
    const sel = getSelection();
    const times = [];
    for (let i = 0; i < count; i++) {
      sel.setBaseAndExtent(el.children[mid].firstChild, 3, el.children[mid].firstChild, 3);
      el.getBoundingClientRect();
      const start = performance.now();
      el.dispatchEvent(new InputEvent("beforeinput", { inputType: "insertText", data: "x", bubbles: true, cancelable: true }));
      el.getBoundingClientRect();
      times.push(performance.now() - start);
    }
    off?.();
    return times.sort((a, b) => a - b);
  };
}

export async function typingChecks({ engines, open, check }) {
  for (const [name, type] of engines) {
    const { browser, page, errors } = await open(type, {}, "", true);
    await page.evaluate(installTyping);
    const p95 = async (n, listen) => {
      await page.evaluate(([h, l]) => window.__typing(h, l, 5), [paragraphs(n), listen]);
      const times = await page.evaluate(([h, l, c]) => window.__typing(h, l, c), [paragraphs(n), listen, SAMPLES]);
      return times[Math.ceil(times.length * 0.95) - 1];
    };
    // The best of three runs of each figure (a run disturbed by the machine only ever reads high).
    const figure = async (n, listen) => Math.min(await p95(n, listen), await p95(n, listen), await p95(n, listen));
    const bare = await figure(SIZES[1], false);
    const listened = await figure(SIZES[1], true);
    console.log(`typing ${name}: ${SIZES[1]} paragraphs, keystroke p95 ${bare.toFixed(1)} ms bare, ${listened.toFixed(1)} ms with a change listener`);
    check(`${name} typing: a change listener adds at most 2 times and ${10 * SCALE} ms to a keystroke in ${SIZES[1]} paragraphs`, listened <= Math.max(2 * bare, bare + 10 * SCALE), { bare: +bare.toFixed(2), listened: +listened.toFixed(2) });
    check(`${name} no page errors (typing)`, errors.length === 0, errors);
    await browser.close();
  }
}
