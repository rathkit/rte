// A document of 50,000 paragraphs (roadmap 3.9, issue 47), the size the editor is held to: find, select all, printing, undo and redo, tables,
// footnotes, and what typing, Enter, paste and scrolling cost. Above 200 blocks the editor draws groups of about 100 that the browser skips
// while off screen (largedoc.mjs checks that shape); these checks hold the features that have to work through the skipping, at the size
// the supported limit names. Printing is Chromium's (a PDF is not available from the other engines' drivers).

const SIZE = 50000;
// Shared runners are slower and noisier; the limits in milliseconds are doubled there, as the speed budgets are (RTE_SPEED_SCALE).
const SCALE = Number(process.env.RTE_SPEED_SCALE ?? 1);
const SAMPLES = 20;

export async function bigDocumentChecks({ engines, open, check }) {
  for (const [name, type] of engines) {
    const { browser, page, errors } = await open(type, {}, "", true);
    await page.evaluate(() => {
      const el = document.getElementById("ed");
      const editor = window.__demo.editor;
      // The blocks in order, through the groups.
      window.__blocks = () => [...el.querySelectorAll(":scope > *, :scope > [data-rte-group] > *")].filter((n) => !n.hasAttribute("data-rte-group"));
      window.__load = (html) => { editor.setHtml(html); editor.focus(); };
      window.__at = (k, offset) => { const pos = { path: [k], offset }; const r = editor.rangeFor(pos, pos); editor.selectDom(r.startContainer, r.startOffset, r.startContainer, r.startOffset); };
      window.__input = (inputType, data) => el.dispatchEvent(new InputEvent("beforeinput", { inputType, data, bubbles: true, cancelable: true }));
    });
    // The document is made inside the page: seven megabytes of markup are not sent through the driver each time.
    await page.evaluate((n) => { window.__plain = Array.from({ length: n }, (_, i) => `<p>Paragraph ${i} of the long document</p>`).join(""); }, SIZE);
    const load = (html) => (html === undefined ? page.evaluate(() => window.__load(window.__plain)) : page.evaluate((h) => window.__load(h), html));

    // --- find: the find plugin finds the last paragraph, selects it and the page shows the selection there; the browser's own find-in-page
    // (window.find, which the browser's find bar runs) finds text inside groups that are skipped while off screen.
    await load();
    const found = await page.evaluate((n) => {
      const editor = window.__demo.editor;
      editor.commands.run("find.set", { query: `Paragraph ${n - 1} ` });
      const moved = editor.commands.run("find.next");
      const last = window.__blocks().at(-1);
      return { moved, path: editor.selection.focus.path[0], inLast: last.contains(getSelection().focusNode), blocks: window.__blocks().length };
    }, SIZE);
    check(`${name} 50,000 paragraphs: find selects the last paragraph, and the page shows the selection in it`, found.moved && found.path === SIZE - 1 && found.inLast && found.blocks === SIZE, found);
    const inPage = await page.evaluate((n) => {
      getSelection().removeAllRanges();
      const ok = window.find(`Paragraph ${n - 5} of`, true, false, true);
      return { ok, text: getSelection().toString().slice(0, 30) };
    }, SIZE);
    check(`${name} 50,000 paragraphs: the browser's find-in-page finds a paragraph near the end`, inPage.ok && inPage.text === `Paragraph ${SIZE - 5} of`, inPage);

    // --- select all: from the start of the first block to the end of the last, in the model; the page shows it as a highlight (a selection
    // across every group would have the browser lay out all of them, a second or two), and writes its own selection when a key moves it
    await load();
    const all = await page.evaluate(async (n) => {
      const editor = window.__demo.editor;
      const el = document.getElementById("ed");
      const t0 = performance.now();
      editor.selectAll();
      const took = performance.now() - t0;
      el.getBoundingClientRect();
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
      const shown = performance.now() - t0;
      const { anchor, focus } = editor.selection;
      const highlighted = CSS.highlights?.has("rte-selection") ?? false;
      // An arrow key has the page's selection written first, so the browser moves from the whole document.
      el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", shiftKey: true, bubbles: true, cancelable: true }));
      const blocks = window.__blocks();
      const sel = getSelection();
      return { anchor: anchor.path.join() + ":" + anchor.offset, focus: focus.path.join() + ":" + focus.offset, highlighted, stillHighlighted: CSS.highlights?.has("rte-selection") ?? false, startsInFirst: blocks[0].contains(sel.anchorNode), endsInLast: blocks.at(-1).contains(sel.focusNode), took: Math.round(took), shown: Math.round(shown), n };
    }, SIZE);
    check(`${name} 50,000 paragraphs: select all runs from the start of the first paragraph to the end of the last`, all.anchor === "0:0" && all.focus === `${SIZE - 1}:${`Paragraph ${SIZE - 1} of the long document`.length}` && all.startsInFirst && all.endsInLast && all.highlighted && !all.stillHighlighted, all);
    check(`${name} 50,000 paragraphs: select all is on the page within ${400 * SCALE} ms`, all.shown <= 400 * SCALE, all.shown);
    console.log(`select all ${name}: ${all.took} ms in the call, ${all.shown} ms until it is shown, at ${SIZE} paragraphs`);

    // --- undo and redo of an Enter in the middle, and of typing: the document and the page come back, block for block
    const history = await page.evaluate((n) => {
      const editor = window.__demo.editor;
      window.__load(Array.from({ length: n }, (_, i) => `<p>Paragraph ${i} of the long document</p>`).join(""));
      const start = editor.getHtml();
      window.__at(n / 2, 4);
      window.__input("insertParagraph");
      const afterEnter = { blocks: window.__blocks().length, model: editor.doc.blocks.length, texts: window.__blocks().slice(n / 2, n / 2 + 2).map((b) => b.textContent) };
      window.__input("insertText", "x");
      editor.undo();
      editor.undo();
      const undone = { blocks: window.__blocks().length, same: editor.getHtml() === start, domOrder: window.__blocks().every((b, i) => i % 5000 !== 0 || b.textContent === `Paragraph ${i} of the long document`) };
      editor.redo();
      const redone = { blocks: window.__blocks().length, texts: window.__blocks().slice(n / 2, n / 2 + 2).map((b) => b.textContent) };
      return { afterEnter, undone, redone };
    }, SIZE);
    check(`${name} 50,000 paragraphs: Enter in the middle, undo and redo leave the page in the model's order`, history.afterEnter.blocks === SIZE + 1 && history.afterEnter.model === SIZE + 1 && history.afterEnter.texts.join("|") === `Para|graph ${SIZE / 2} of the long document` && history.undone.blocks === SIZE && history.undone.same && history.undone.domOrder && history.redone.blocks === SIZE + 1, history);

    // --- a table in the middle: cells selected across it are marked, and the grips come with the caret
    const table = `<table><tbody><tr><td>a1</td><td>a2</td><td>a3</td></tr><tr><td>b1</td><td>b2</td><td>b3</td></tr><tr><td>c1</td><td>c2</td><td>c3</td></tr></tbody></table>`;
    const before = Array.from({ length: SIZE / 2 }, (_, i) => `<p>Paragraph ${i} of the long document</p>`).join("");
    await load(before + table + before);
    const cells = await page.evaluate(() => {
      const editor = window.__demo.editor;
      const td = (text) => { const c = [...document.querySelectorAll("#ed td")].find((x) => x.textContent === text); return c.firstChild.firstChild ?? c.firstChild; };
      const a = td("a1"), b = td("b2");
      editor.selectDom(a, 0, b, 1);
      document.dispatchEvent(new Event("selectionchange"));
      const marked = [...document.querySelectorAll("#ed [data-rte-cell-selected]")].map((c) => c.textContent).join();
      const t = td("c3");
      editor.selectDom(t, 1, t, 1);
      document.dispatchEvent(new Event("selectionchange"));
      return { marked, grips: [...document.querySelectorAll("[data-rte-grip]")].map((g) => g.getAttribute("data-rte-grip")).sort().join(), tableIn: document.querySelector("#ed table").parentNode.hasAttribute("data-rte-group") };
    });
    check(`${name} 50,000 paragraphs: a table among them marks the cells selected across it and shows the grips for the caret in it`, cells.marked === "a1,a2,b1,b2" && /column/.test(cells.grips) && /row/.test(cells.grips) && cells.tableIn, cells);
    const typed = await page.evaluate(() => {
      const kept = [...document.querySelectorAll("#ed td")];
      kept.forEach((c) => { c.__kept = true; });
      const cell = kept.find((c) => c.textContent === "b2");
      const text = cell.firstChild.firstChild ?? cell.firstChild;
      window.__demo.editor.selectDom(text, 1, text, 1);
      for (let i = 0; i < 3; i++) window.__input("insertText", "x");
      const now = [...document.querySelectorAll("#ed td")];
      return { redrawn: now.filter((c) => !c.__kept).length, text: [...document.querySelectorAll("#ed td")].find((c) => c.textContent.startsWith("b"))?.textContent };
    });
    check(`${name} 50,000 paragraphs: typing in a table cell redraws no other cell`, typed.redrawn <= 1, typed);

    // --- footnotes: references in groups far apart are numbered in order, and a block added before them moves no number out of order
    const notes = await page.evaluate((n) => {
      const editor = window.__demo.editor;
      const html = Array.from({ length: n }, (_, i) => (i === 10 || i === n / 2 || i === n - 10 ? `<p>Paragraph ${i} with a note<sup data-note="n${i}"></sup>.</p>` : `<p>Paragraph ${i} of the long document</p>`)).join("");
      window.__load(html);
      const numbers = () => [...document.querySelectorAll("#ed sup[data-rte-note]")].map((s) => s.textContent).join();
      const first = numbers();
      window.__at(5, 3);
      window.__input("insertParagraph");
      const afterEnter = numbers();
      editor.undo();
      return { first, afterEnter, blocks: window.__blocks().length, lists: document.querySelectorAll("#ed [data-rte-notes]").length };
    }, SIZE);
    check(`${name} 50,000 paragraphs: footnote references in groups far apart are numbered 1, 2, 3, also after an Enter above them`, notes.first === "1,2,3" && notes.afterEnter === "1,2,3" && notes.lists === 1, notes);

    // --- copy and drag across the edge of a group carry the blocks as saved HTML, with no group in it (a document of a thousand blocks is in groups)
    const carried = await page.evaluate(() => {
      const editor = window.__demo.editor;
      window.__load(Array.from({ length: 1000 }, (_, i) => `<p>P${i}</p>`).join(""));
      const blocks = window.__blocks();
      editor.selectDom(blocks[98].firstChild, 1, blocks[101].firstChild, 2);
      document.dispatchEvent(new Event("selectionchange"));
      const copied = new DataTransfer();
      document.getElementById("ed").dispatchEvent(new ClipboardEvent("copy", { clipboardData: copied, bubbles: true, cancelable: true }));
      const dragged = new DataTransfer();
      blocks[99].dispatchEvent(new DragEvent("dragstart", { dataTransfer: dragged, bubbles: true, cancelable: true }));
      return { copied: copied.getData("text/html"), dragged: dragged.getData("text/html"), groupsInPage: document.querySelectorAll("#ed [data-rte-group]").length };
    });
    const wanted = "<p>98</p><p>P99</p><p>P100</p><p>P1</p>";
    // (Firefox does not let a script-made clipboard event carry data, so there only the drag is read.)
    check(`${name} a long document: copy and drag from one group into the next carry the blocks as saved HTML, with no group in it`, carried.groupsInPage > 1 && carried.dragged === wanted && (carried.copied === wanted || (name === "firefox" && carried.copied === "")), carried);

    // --- past the size the editor is held to (50,000 top-level blocks) it says so, once each time a document grows past it
    const warned = await page.evaluate(async (n) => {
      const { Editor } = await import("/dist/dom/index.js");
      const seen = [];
      const element = document.createElement("div");
      document.body.appendChild(element);
      const editor = new Editor({ element, onWarning: (w) => seen.push(w) });
      const doc = (count) => Array.from({ length: count }, (_, i) => `<p>${i}</p>`).join("");
      editor.setHtml(doc(n));
      const atLimit = seen.length;
      editor.setHtml(doc(n + 1));
      const over = seen.length;
      editor.setHtml(doc(n + 2));
      const stillOver = seen.length;
      editor.setHtml(doc(10));
      editor.setHtml(doc(n + 1));
      const message = seen[0]?.message ?? "";
      editor.destroy();
      element.remove();
      return { atLimit, over, stillOver, again: seen.length, codes: [...new Set(seen.map((w) => w.code))].join(), message: message.slice(0, 60) };
    }, SIZE);
    check(`${name} 50,000 paragraphs are not warned about, 50,001 are, once, and again when a document grows past the size a second time`, warned.atLimit === 0 && warned.over === 1 && warned.stillOver === 1 && warned.again === 2 && warned.codes === "large-document", warned);

    check(`${name} no page errors (50,000 paragraphs)`, errors.length === 0, errors);
    await browser.close();
  }
}

/** What a keystroke, Enter, a paste and a wheel step cost at 50,000 paragraphs, 95th percentile of 20, best of 3; the limits are the ones the figures before grouping broke. */
export async function bigDocumentSpeedChecks({ engines, open, check }) {
  for (const [name, type] of engines) {
    const { browser, page, errors } = await open(type, { viewport: { width: 1280, height: 720 } }, "", true);
    await page.evaluate(() => {
      const el = document.getElementById("ed");
      const editor = window.__demo.editor;
      window.__speed = (kind, count, fresh) => {
        if (fresh) { editor.setHtml(window.__doc); editor.focus(); }
        const times = [];
        for (let i = 0; i < count; i++) {
          const mid = Math.floor(editor.doc.blocks.length / 2);
          const pos = { path: [mid], offset: 3 };
          const r = editor.rangeFor(pos, pos);
          editor.selectDom(r.startContainer, r.startOffset, r.startContainer, r.startOffset);
          el.getBoundingClientRect();
          const start = performance.now();
          if (kind === "typing") el.dispatchEvent(new InputEvent("beforeinput", { inputType: "insertText", data: "x", bubbles: true, cancelable: true }));
          else if (kind === "Enter") el.dispatchEvent(new InputEvent("beforeinput", { inputType: "insertParagraph", bubbles: true, cancelable: true }));
          else editor.paste({ text: "one\n\ntwo\n\nthree" });
          el.getBoundingClientRect();
          times.push(performance.now() - start);
          if (kind !== "typing") editor.undo();
        }
        return times.sort((a, b) => a - b);
      };
    });
    // The document is made inside the page and loaded once for each kind of edit (Enter and paste are undone after each, typing leaves the blocks as they are).
    await page.evaluate((n) => { window.__doc = Array.from({ length: n }, (_, i) => `<p>Paragraph ${i} has <strong>bold words</strong>, some <em>emphasis</em> and a <a href="https://example.com/${i}">link</a> in about ninety characters.</p>`).join(""); }, SIZE);
    // Before grouping, at this size, p95 in Chromium / Firefox / WebKit: typing 24 / 30 / 37 ms, Enter 39 (88 at worst) / 61 / 98 ms, paste 41 ms in Chromium;
    // after it: typing 2 / 8 / 5, Enter 15 / 20 / 25, paste 20 / 26 / 20.
    const limits = { typing: 20, Enter: 35, paste: 35 };
    for (const kind of ["typing", "Enter", "paste"]) {
      await page.evaluate((k) => window.__speed(k, 3, true), kind);
      let best = Infinity;
      for (let run = 0; run < 3; run++) {
        const times = await page.evaluate(([k, c]) => window.__speed(k, c, false), [kind, SAMPLES]);
        best = Math.min(best, times[Math.ceil(times.length * 0.95) - 1]);
      }
      console.log(`speed ${name} ${SIZE} paragraphs ${kind}: p95 ${best.toFixed(1)} ms`);
      check(`${name} 50,000 paragraphs: ${kind === "typing" ? "a keystroke in the middle" : kind === "Enter" ? "Enter in the middle" : "a paste of three paragraphs in the middle"} takes at most ${limits[kind]} ms (p95)`, best <= limits[kind] * SCALE, { p95: +best.toFixed(1) });
    }

    // One wheel step (2,000 px) to the second frame after it, from the driver's side, which has a floor of about 50 ms of its own.
    // Chromium and WebKit are held to a limit; Firefox's step is printed (it scrolls by its own smooth animation, which this waits for).
    await page.evaluate(() => { window.__demo.editor.setHtml(window.__doc); window.scrollTo(0, 0); });
    await page.mouse.move(400, 300);
    const frames = () => page.evaluate("new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))");
    await frames();
    const steps = [];
    for (let i = 0; i < 12; i++) {
      const started = performance.now();
      await page.mouse.wheel(0, 2000);
      await frames();
      steps.push(performance.now() - started);
    }
    steps.sort((a, b) => a - b);
    const median = steps[Math.floor(steps.length / 2)];
    const moved = await page.evaluate(() => Math.round(scrollY));
    console.log(`speed ${name} ${SIZE} paragraphs: one wheel step median ${median.toFixed(0)} ms, scrolled ${moved} px`);
    check(`${name} 50,000 paragraphs: the wheel scrolls the page`, moved > 3000, { moved });
    if (name !== "firefox") check(`${name} 50,000 paragraphs: one wheel step of scrolling takes at most 250 ms (median)`, median <= 250 * SCALE, { median: +median.toFixed(0) });
    check(`${name} no page errors (50,000 paragraphs, speed)`, errors.length === 0, errors);
    await browser.close();
  }
}

/**
 * Printing (Chromium: the other engines' drivers make no PDF). The page count grows in step with the document, and a link in each group
 * and in the last block is in the PDF, which it is only if that block was painted: content that was skipped for being off screen is not.
 */
export async function bigDocumentPrintChecks({ engines, open, check }) {
  const chromium = engines.find(([name]) => name === "chromium");
  if (!chromium) return;
  const { browser, page, errors } = await open(chromium[1], {}, "", true);
  const print = async (n) => {
    await page.evaluate((count) => {
      window.__demo.editor.setHtml(Array.from({ length: count }, (_, i) => (i % 1000 === 500 || i === count - 1 ? `<p>Paragraph <a href="https://example.test/m${i}">${i}</a> of the document</p>` : `<p>Paragraph ${i} of the document</p>`)).join(""));
    }, n);
    const text = (await page.pdf({ format: "A4" })).toString("latin1");
    const pages = (text.match(/\/Type\s*\/Page[^s]/g) ?? []).length;
    const marks = new Set([...text.matchAll(/example\.test\/m(\d+)/g)].map((m) => Number(m[1])));
    return { pages, marks: marks.size, last: Math.max(...marks) };
  };
  const small = await print(10000);
  const big = await print(SIZE);
  const expected = Math.floor(SIZE / 1000) + 1;
  check("chromium print: the page count grows in step with the document (50,000 paragraphs is five times 10,000)", big.pages > small.pages * 4.5 && big.pages < small.pages * 5.5, { small, big });
  check("chromium print: a link in the last paragraph and one in every thousandth is in the PDF of 50,000 paragraphs", big.last === SIZE - 1 && big.marks === expected, { big, expected });
  check("chromium no page errors (print)", errors.length === 0, errors);
  await browser.close();
}
