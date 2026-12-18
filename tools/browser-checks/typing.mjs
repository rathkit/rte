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
    // The blocks, through the groups a long document is drawn in.
    const blocks = [...el.querySelectorAll(":scope > *, :scope > [data-rte-group] > *")].filter((n) => !n.hasAttribute("data-rte-group"));
    const mid = Math.floor(blocks.length / 2);
    const sel = getSelection();
    const times = [];
    for (let i = 0; i < count; i++) {
      sel.setBaseAndExtent(blocks[mid].firstChild, 3, blocks[mid].firstChild, 3);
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

/**
 * What a keystroke leaves alone, not timed: typing in one block keeps that block's element, keeps every other element and every other
 * block's text, and makes no change to the root's list of children (the browser has then no reason to lay every block out again).
 */
export async function typingStructureChecks({ engines, open, check }) {
  const html = Array.from({ length: 200 }, (_, i) => (i % 5 === 1 ? `<h2>Heading ${i}</h2>` : i % 5 === 3 ? `<ul><li>item ${i}</li><li>more ${i}</li></ul>` : `<p>Paragraph ${i} has <strong>bold words</strong> and a <a href="https://example.com/${i}">link</a>.</p>`)).join("");
  for (const [name, type] of engines) {
    const { browser, page, errors } = await open(type, {}, "", true);
    for (const mid of [100, 101, 103]) {
      const seen = await page.evaluate(([h, mid]) => {
        const editor = window.__demo.editor;
        editor.setHtml(h);
        editor.focus();
        const el = document.getElementById("ed");
        const before = [...el.children];
        const texts = before.map((c) => c.textContent);
        const leaves = before.map((c) => c.querySelector("li")?.firstChild ?? c.firstChild);
        const records = [];
        const watch = new MutationObserver((r) => records.push(...r));
        watch.observe(el, { childList: true });
        const target = before[mid].querySelector("li") ?? before[mid];
        getSelection().setBaseAndExtent(target.firstChild, 3, target.firstChild, 3);
        for (let i = 0; i < 5; i++) el.dispatchEvent(new InputEvent("beforeinput", { inputType: "insertText", data: "x", bubbles: true, cancelable: true }));
        records.push(...watch.takeRecords());
        watch.disconnect();
        const after = [...el.children];
        return {
          tag: before[mid].tagName,
          sameElements: after.length === before.length && after.every((c, i) => c === before[i]),
          changedChildList: records.length,
          othersKeepText: after.every((c, i) => i === mid || (c.textContent === texts[i] && (c.querySelector("li")?.firstChild ?? c.firstChild) === leaves[i])),
          typed: after[mid].textContent.includes("xxxxx"),
        };
      }, [html, mid]);
      check(`${name} typing in block ${mid} (${seen.tag}) keeps every element, leaves the other blocks alone and does not change the root's children`, seen.typed && seen.sameElements && seen.changedChildList === 0 && seen.othersKeepText, seen);
    }
    check(`${name} no page errors (typing structure)`, errors.length === 0, errors);
    await browser.close();
  }
}

/**
 * What the editor adds to a change that the browser has to lay out anyway, as the document grows: 1,000 and 10,000 paragraphs. A keystroke in
 * the middle, an Enter and a paste of three paragraphs are each timed (drawn and laid out, 95th percentile of 20, best of 3), and so is the same
 * change made to the page directly (the text of one paragraph; a copy of a paragraph put in after it, once, and three copies), which is the
 * least the browser can do for it. The difference is the editor's own cost; at 10,000 paragraphs it may be at most 2 times that at 1,000
 * paragraphs, or 2 ms more (5 ms for Enter and paste, in Chromium only). (The browser's own cost is not held to this: laying out a page of 10,000 blocks takes it about 3 ms for
 * a change inside one block, and 6 ms when blocks come or go, until long documents were laid out in groups, issue 47. Both are printed.)
 */
export async function typingScalingChecks({ engines, open, check }) {
  const variants = ["typing", "Enter", "paste"];
  for (const [name, type] of engines) {
    const { browser, page, errors } = await open(type, {}, "", true);
    await page.evaluate(() => {
      window.__scale = (html, kind, floor, count) => {
        const editor = window.__demo.editor;
        editor.setHtml(html);
        editor.focus();
        const el = document.getElementById("ed");
        // The blocks, through the groups a long document is drawn in.
        const blocks = () => [...el.querySelectorAll(":scope > *, :scope > [data-rte-group] > *")].filter((n) => !n.hasAttribute("data-rte-group"));
        const mid = Math.floor(blocks().length / 2);
        const sel = getSelection();
        const times = [];
        for (let i = 0; i < count; i++) {
          const block = blocks()[mid];
          sel.setBaseAndExtent(block.firstChild, 3, block.firstChild, 3);
          el.getBoundingClientRect();
          const copies = [];
          const start = performance.now();
          if (floor) {
            // The same change to the page, and the caret put where the change leaves it (which the browser has to lay the page out for).
            if (kind === "typing") { block.firstChild.data = block.firstChild.data + "x"; sel.setBaseAndExtent(block.firstChild, 4, block.firstChild, 4); }
            else {
              for (let k = 0; k < (kind === "Enter" ? 1 : 3); k++) { const c = block.cloneNode(true); (copies.at(-1) ?? block).after(c); copies.push(c); }
              sel.setBaseAndExtent(copies.at(-1).firstChild, 0, copies.at(-1).firstChild, 0);
            }
          } else if (kind === "typing") el.dispatchEvent(new InputEvent("beforeinput", { inputType: "insertText", data: "x", bubbles: true, cancelable: true }));
          else if (kind === "Enter") el.dispatchEvent(new InputEvent("beforeinput", { inputType: "insertParagraph", bubbles: true, cancelable: true }));
          else editor.paste({ text: "one\n\ntwo\n\nthree" });
          el.getBoundingClientRect();
          times.push(performance.now() - start);
          for (const c of copies) c.remove();
          if (!floor && kind !== "typing") editor.undo();
        }
        return times.sort((a, b) => a - b);
      };
    });
    const figure = async (n, kind, floor) => {
      const html = paragraphs(n);
      await page.evaluate(([h, k, f]) => window.__scale(h, k, f, 5), [html, kind, floor]);
      let best = Infinity;
      for (let run = 0; run < 3; run++) {
        const times = await page.evaluate(([h, k, f, c]) => window.__scale(h, k, f, c), [html, kind, floor, SAMPLES]);
        best = Math.min(best, times[Math.ceil(times.length * 0.95) - 1]);
      }
      return best;
    };
    for (const kind of variants) {
      const own = {};
      const line = [];
      for (const n of SIZES) {
        const withEditor = await figure(n, kind, false);
        const floor = await figure(n, kind, true);
        own[n] = Math.max(0, withEditor - floor);
        line.push(`${n}: ${withEditor.toFixed(1)} ms, the browser alone ${floor.toFixed(1)} ms`);
      }
      console.log(`scaling ${name} ${kind}: ${line.join("; ")}`);
      // A change that brings blocks in or takes them out (Enter, paste) costs the browser more at every block that follows, in ways that
      // differ by engine (Firefox and WebKit add 4 to 8 ms at 10,000 paragraphs): it is held to a wider allowance in Chromium, and printed in the others.
      const allowance = (kind === "typing" ? 2 : 5) * SCALE;
      if (kind !== "typing" && name !== "chromium") continue;
      check(`${name} ${kind}: what the editor adds to the browser's own cost at ${SIZES[1]} paragraphs is at most 2 times that at ${SIZES[0]}, or ${allowance} ms more`, own[SIZES[1]] <= Math.max(2 * own[SIZES[0]], own[SIZES[0]] + allowance), { added: Object.fromEntries(Object.entries(own).map(([k, v]) => [k, +v.toFixed(2)])) });
    }
    check(`${name} no page errors (typing scaling)`, errors.length === 0, errors);
    await browser.close();
  }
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

/**
 * Select all in a long document (20,000 paragraphs, and a list and a table at the end): it takes the ends from the document, so it costs less than
 * asking the page for every container (which it did, 0.3 seconds here, 1.5 seconds at 50,000 paragraphs), and it still selects from the start of the first to the end of the last.
 */
export async function selectAllChecks({ engines, open, check }) {
  for (const [name, type] of engines) {
    const { browser, page, errors } = await open(type, {}, "", true);
    const r = await page.evaluate((html) => {
      const editor = window.__demo.editor;
      editor.setHtml(html);
      editor.focus();
      const el = document.getElementById("ed");
      const time = (run) => { const times = []; for (let i = 0; i < 5; i++) { const s = performance.now(); run(); times.push(performance.now() - s); } return Math.min(...times); };
      const asking = time(() => el.querySelectorAll("[data-rte]").length);
      const selecting = time(() => editor.selectAll());
      const sel = editor.selection;
      return { asking, selecting, from: sel.anchor, to: sel.focus, last: editor.doc.blocks.length };
    }, paragraphs(20000) + "<ul><li>one</li><li>two words</li></ul><table><tbody><tr><td>cell a</td><td>cell b</td></tr></tbody></table>");
    check(`${name} select all in 20000 paragraphs takes the model's selection and a highlight, under 150 ms, and does not walk the page`, r.selecting < 150, { asking: +r.asking.toFixed(1), selecting: +r.selecting.toFixed(1) });
    check(`${name} select all runs from the start of the first container to the end of the last`, r.from.path.join(".") === "0" && r.from.offset === 0 && r.to.path.join(".") === `${r.last - 1}.0.1.0` && r.to.offset === 6, r);
    console.log(`select all ${name}: ${r.selecting.toFixed(1)} ms, asking the page for every container ${r.asking.toFixed(1)} ms`);
    check(`${name} no page errors (select all)`, errors.length === 0, errors);
    await browser.close();
  }
}
