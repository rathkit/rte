// Long documents (roadmap 3.9, issue 47). Above 200 top-level blocks the editor draws them in groups: elements of about 100 blocks
// (`data-rte-group`) that the browser skips layout and paint for while off screen, so it looks after hundreds of them at 50,000 blocks
// and not 50,000, and an edit lays out one group. At 200 blocks and fewer the blocks are the root's own children and nothing is marked.
// The page's own position lookups (the caret, the selection, a click), the repair of what a page script changed and the order of the
// blocks have to hold through the groups.

const paragraphs = (n, text = (i) => `P${i}`) => Array.from({ length: n }, (_, i) => `<p>${text(i)}</p>`).join("");

export async function largeDocumentChecks({ engines, open, check }) {
  for (const [name, type] of engines) {
    const { browser, page, errors } = await open(type, {}, "", true);
    // The page side: the shape of what is drawn, whatever the document's size.
    await page.evaluate(() => {
      const el = document.getElementById("ed");
      const blocks = () => [...el.querySelectorAll(":scope > *, :scope > [data-rte-group] > *")].filter((n) => !n.hasAttribute("data-rte-group"));
      window.__shape = (html) => {
        if (html !== undefined) window.__demo.editor.setHtml(html);
        const groups = [...el.children].filter((c) => c.hasAttribute("data-rte-group"));
        const all = blocks();
        return {
          blocks: all.length,
          groups: groups.length,
          flat: [...el.children].every((c) => !c.hasAttribute("data-rte-group")),
          allGrouped: groups.length === el.children.length,
          sizes: groups.map((g) => g.children.length),
          groupsMarked: groups.every((g) => g.style.contentVisibility === "auto"),
          blocksMarked: all.filter((b) => b.style.contentVisibility).length,
          texts: all.map((b) => b.textContent),
        };
      };
      window.__blocks = blocks;
    });
    const shape = (html) => page.evaluate((h) => { const s = window.__shape(h); return { ...s, texts: undefined, first: s.texts[0], last: s.texts.at(-1) }; }, html);

    const small = await shape(paragraphs(200));
    check(`${name} 200 blocks are the root's own children and nothing is marked`, small.blocks === 200 && small.flat && small.groups === 0 && small.blocksMarked === 0, small);
    const one = await shape(paragraphs(201));
    check(`${name} 201 blocks are drawn in groups, every group marked to skip layout while off screen and no block marked`, one.blocks === 201 && one.allGrouped && one.groups === 3 && one.groupsMarked && one.blocksMarked === 0 && one.sizes.join() === "100,100,1", one);
    const long = await shape(paragraphs(5000, (i) => `${"long text ".repeat(30)}${i}`));
    check(`${name} a long document of long blocks is drawn in groups of 100`, long.blocks === 5000 && long.groups === 50 && long.sizes.every((s) => s === 100) && long.groupsMarked, { ...long, sizes: long.sizes.slice(0, 3) });

    // The document shrinking below the limit, and growing past it, changes how it is drawn.
    const shrunk = await page.evaluate(() => {
      const ed = window.__demo.editor;
      ed.setHtml(`${Array.from({ length: 300 }, (_, i) => `<p>P${i}</p>`).join("")}`);
      ed.setHtml(Array.from({ length: 10 }, (_, i) => `<p>P${i}</p>`).join(""));
      const s = window.__shape();
      return { blocks: s.blocks, flat: s.flat, texts: s.texts.join() };
    });
    check(`${name} a document that shrinks to 10 blocks is drawn flat again, in order`, shrunk.blocks === 10 && shrunk.flat && shrunk.texts === "P0,P1,P2,P3,P4,P5,P6,P7,P8,P9", shrunk);

    // The position of the caret, found through the groups: a click in a block of the third group, Enter there, and the block's index in the model.
    await page.evaluate((h) => { window.__demo.editor.setHtml(h); window.__demo.editor.focus(); }, paragraphs(1000));
    const at = await page.evaluate(() => {
      const ed = window.__demo.editor;
      const target = window.__blocks()[250];
      ed.selectDom(target.firstChild, 1, target.firstChild, 1);
      const path = ed.selection.focus.path[0];
      const back = ed.rangeFor(ed.selection.focus, ed.selection.focus);
      return { path, offset: ed.selection.focus.offset, rangeIn: back?.startContainer === target.firstChild, same: back?.startContainer.parentNode === target };
    });
    check(`${name} a caret in the 251st block is at its place in the model, and its place on the page comes back`, at.path === 250 && at.offset === 1 && at.same, at);

    // Edits keep the other groups as they are: Enter near the top moves nothing in the groups after the first, and groups stay between empty and 200.
    const edits = await page.evaluate(() => {
      const ed = window.__demo.editor;
      const el = document.getElementById("ed");
      const before = [...el.children];
      const kept = window.__blocks().map((b) => b);
      const records = [];
      const watch = new MutationObserver((r) => records.push(...r));
      watch.observe(el, { childList: true, subtree: true });
      const target = kept[5];
      ed.selectDom(target.firstChild, 1, target.firstChild, 1);
      el.dispatchEvent(new InputEvent("beforeinput", { inputType: "insertParagraph", bubbles: true, cancelable: true }));
      records.push(...watch.takeRecords());
      watch.disconnect();
      const touched = new Set(records.filter((r) => r.target === el || r.target.hasAttribute?.("data-rte-group")).map((r) => (r.target === el ? "root" : [...el.children].indexOf(r.target))));
      const s = window.__shape();
      return { sizes: s.sizes.slice(0, 3), groups: s.groups, touched: [...touched].join(), others: window.__blocks().slice(7).every((b, i) => b === kept[6 + i]), texts: s.texts.slice(4, 9).join(), same: [...el.children].slice(1).every((c, i) => c === before[i + 1]) };
    });
    check(`${name} Enter near the top changes only the first group: the other groups and their blocks are the same elements`, edits.groups === 10 && edits.sizes.join() === "101,100,100" && edits.touched === "0" && edits.others && edits.same && edits.texts === "P4,P,5,P6,P7", edits);

    // Many paragraphs pasted in one place split the group they landed in, so none is more than twice the size; blocks removed leave no empty group.
    const pasted = await page.evaluate(() => {
      const ed = window.__demo.editor;
      ed.setHtml(Array.from({ length: 1000 }, (_, i) => `<p>P${i}</p>`).join(""));
      const target = window.__blocks()[250];
      const groupsBefore = [...document.getElementById("ed").children];
      ed.selectDom(target.firstChild, 2, target.firstChild, 2);
      ed.paste({ text: Array.from({ length: 700 }, (_, i) => `N${i}`).join("\n\n") });
      const grown = window.__shape();
      const groupsAfter = [...document.getElementById("ed").children];
      // The groups after the one it landed in are the same elements, in the same order.
      const untouched = groupsBefore.slice(3).every((g, i) => groupsAfter.at(-(groupsBefore.length - 3) + i) === g);
      // Remove the whole of a group's blocks: select from the end of the block before it to the end of its last.
      ed.setHtml(Array.from({ length: 1000 }, (_, i) => `<p>P${i}</p>`).join(""));
      const a = window.__blocks()[299], b = window.__blocks()[399];
      ed.selectDom(a.firstChild, a.firstChild.length, b.firstChild, b.firstChild.length);
      document.getElementById("ed").dispatchEvent(new InputEvent("beforeinput", { inputType: "deleteContentBackward", bubbles: true, cancelable: true }));
      const gone = window.__shape();
      return { untouched, grownBlocks: grown.blocks, grownMax: Math.max(...grown.sizes), grownMin: Math.min(...grown.sizes), goneBlocks: gone.blocks, goneMin: Math.min(...gone.sizes), goneGroups: gone.groups, goneJoined: gone.texts.slice(298, 301).join() };
    });
    check(`${name} a paste of 700 blocks goes into groups of its own beside the group it landed in, none is over 200 blocks and the groups after are the same elements`, pasted.grownBlocks > 1600 && pasted.grownMax <= 200 && pasted.grownMin > 0 && pasted.untouched, pasted);
    check(`${name} removing the hundred blocks of a group leaves no empty group`, pasted.goneBlocks === 900 && pasted.goneGroups === 9 && pasted.goneMin > 0 && pasted.goneJoined === "P298,P299,P400", pasted);

    // The order of the blocks on the page is the order in the model after many edits in many places.
    const order = await page.evaluate(() => {
      const ed = window.__demo.editor;
      const el = document.getElementById("ed");
      ed.setHtml(Array.from({ length: 1500 }, (_, i) => `<p>P${i}</p>`).join(""));
      ed.focus();
      let seed = 7;
      const next = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
      for (let step = 0; step < 120; step++) {
        const all = window.__blocks();
        const target = all[next(all.length)];
        ed.selectDom(target.firstChild, 1, target.firstChild, 1);
        const kind = next(4);
        const type = kind === 0 ? "insertParagraph" : kind === 1 ? "deleteContentBackward" : "insertText";
        if (kind === 1) ed.selectDom(target.firstChild, 0, target.firstChild, 0);
        el.dispatchEvent(new InputEvent("beforeinput", { inputType: type, data: type === "insertText" ? "x" : undefined, bubbles: true, cancelable: true }));
        if (step % 40 === 39) ed.undo();
      }
      const domTexts = window.__blocks().map((b) => b.textContent);
      const modelTexts = [...ed.getHtml().matchAll(/<p>(.*?)<\/p>/g)].map((m) => m[1]);
      const s = window.__shape();
      return { same: domTexts.length === modelTexts.length && domTexts.every((t, i) => t === modelTexts[i]), blocks: domTexts.length, model: modelTexts.length, empty: s.sizes.includes(0), max: Math.max(...s.sizes), allGrouped: s.allGrouped };
    });
    check(`${name} after 120 Enter, Backspace and typing edits and an undo in many places the page shows the blocks in the model's order, in groups none empty or over 200`, order.same && !order.empty && order.max <= 200 && order.allGrouped, order);

    // Something other than the editor changed the page (an extension, an input method): the next change draws the blocks again from the model.
    const repaired = await page.evaluate(() => {
      const ed = window.__demo.editor;
      ed.setHtml(Array.from({ length: 1000 }, (_, i) => `<p>P${i}</p>`).join(""));
      ed.focus();
      const blocks = window.__blocks();
      blocks[700].firstChild.data = "tampered";
      const stray = document.createElement("p");
      stray.textContent = "stray";
      blocks[100].parentNode.insertBefore(stray, blocks[100]);
      blocks[300].remove();
      const target = window.__blocks().find((b) => b.textContent === "P5");
      ed.selectDom(target.firstChild, 1, target.firstChild, 1);
      return new Promise((resolve) => setTimeout(() => {
        document.getElementById("ed").dispatchEvent(new InputEvent("beforeinput", { inputType: "insertText", data: "x", bubbles: true, cancelable: true }));
        const s = window.__shape();
        resolve({ blocks: s.blocks, tampered: s.texts.includes("tampered"), stray: s.texts.includes("stray"), restored: s.texts[700] === "P700" && s.texts[300] === "P300" && s.texts[5] === "Px5" });
      }, 20));
    });
    check(`${name} a change made to the page behind the editor's back (text changed, a block added, one removed) is drawn again from the model`, repaired.blocks === 1000 && !repaired.tampered && !repaired.stray && repaired.restored, repaired);

    // Select all runs from the start of the first block to the end of the last, whatever the groups.
    const all = await page.evaluate(() => {
      const ed = window.__demo.editor;
      ed.setHtml(Array.from({ length: 3000 }, (_, i) => `<p>P${i}</p>`).join(""));
      ed.focus();
      ed.selectAll();
      const model = JSON.stringify([ed.selection.anchor, ed.selection.focus]);
      // A key that moves the page's selection has the editor's written to it first (the page shows a select all of groups as a highlight).
      document.getElementById("ed").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", shiftKey: true, bubbles: true, cancelable: true }));
      const sel = getSelection();
      const blocks = window.__blocks();
      return { model, startsInFirst: blocks[0].contains(sel.anchorNode), endsInLast: blocks.at(-1).contains(sel.focusNode), last: ed.selection.focus.path[0] };
    });
    check(`${name} select all runs from the first block to the last through the groups`, all.startsInFirst && all.endsInLast && all.last === 2999, all);

    check(`${name} no page errors (large documents)`, errors.length === 0, errors);
    await browser.close();

    // The space between blocks is the same where one group ends and the next begins as inside a group, with the interface's stylesheet.
    // (Margins do not run together across the edge of a group, which is why the stylesheet gives the first block of a group no top margin;
    // with no stylesheet at all the browser's own margins add up there.)
    const ui = await open(type, {}, "", "ui");
    const gaps = await ui.page.evaluate(() => {
      const { editor } = window.__one;
      editor.setHtml(Array.from({ length: 300 }, (_, i) => `<p>Paragraph ${i}</p>`).join(""));
      const el = editor.element;
      const blocks = [...el.querySelectorAll(":scope > [data-rte-group] > *")];
      // Groups are skipped while off screen, so each is laid out in full for the measuring (contain, without the skipping).
      for (const g of el.querySelectorAll("[data-rte-group]")) { g.style.contentVisibility = "visible"; g.style.contain = "layout style paint"; }
      const top = (b) => b.getBoundingClientRect().top;
      const gap = (i) => top(blocks[i + 1]) - top(blocks[i]);
      return { blocks: blocks.length, inside: gap(50), atFirstEdge: gap(99), atSecondEdge: gap(199) };
    });
    check(`${name} with the interface's stylesheet the space between paragraphs is the same at the edge of a group as inside it`, gaps.blocks === 300 && Math.abs(gaps.atFirstEdge - gaps.inside) < 0.5 && Math.abs(gaps.atSecondEdge - gaps.inside) < 0.5, gaps);
    await ui.browser.close();
  }
}
