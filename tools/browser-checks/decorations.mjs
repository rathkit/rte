// Range decorations (roadmap 6.3) in real browsers: highlights are drawn without changing the page, follow typing and undo, two
// editors on a page do not disturb each other's, and find paints its matches the same way with no interface at all. Called from
// run.mjs with its helpers, so the checks are counted with the others.

/** The 95th percentile of typing a character in the middle of 5,000 paragraphs, drawing included, with this many highlights. */
async function typingWith(open, type, count) {
  const { browser, page } = await open(type);
  const p95 = await page.evaluate(async (n) => {
    const { Editor } = await import("/dist/dom/index.js");
    const { decorations } = await import("/dist/decorations/index.js");
    const marks = decorations();
    const element = document.body.appendChild(document.createElement("div"));
    const html = Array.from({ length: 5000 }, (_, i) => `<p>Paragraph ${i} has <strong>bold words</strong>, some <em>emphasis</em> and about ninety characters in all.</p>`).join("");
    const editor = new Editor({ element, html, plugins: [marks] });
    const layer = marks.layer("comments");
    for (let i = 0; i < n; i++) layer.set(`c${i}`, { path: [i * 25], offset: 0 }, { path: [i * 25], offset: 9 });
    editor.focus();
    const times = [];
    for (let i = 0; i < 20; i++) {
      editor.setSelection({ anchor: { path: [2500], offset: 3 }, focus: { path: [2500], offset: 3 } });
      const start = performance.now();
      element.dispatchEvent(new InputEvent("beforeinput", { inputType: "insertText", data: "x", bubbles: true, cancelable: true }));
      await new Promise((done) => queueMicrotask(done));
      element.getBoundingClientRect();
      times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    return times[Math.ceil(times.length * 0.95) - 1];
  }, count);
  await browser.close();
  return p95;
}

export async function decorationChecks({ engines, open, check }) {
  const chromium = engines.find(([name]) => name === "chromium");
  if (chromium) {
    // Shared machines are slower and noisier than a desk: RTE_SPEED_SCALE widens the budget, as for the other speed checks.
    const scale = Number(process.env.RTE_SPEED_SCALE ?? 1);
    const without = await typingWith(open, chromium[1], 0);
    const withThem = await typingWith(open, chromium[1], 200);
    console.log(`speed 5000 paragraphs, type p95: ${without.toFixed(1)} ms with no highlights, ${withThem.toFixed(1)} ms with 200`);
    check("chromium speed: typing in 5000 paragraphs with 200 highlights within 30 ms (p95)", withThem <= 30 * scale, { without, withThem });
  }
  for (const [name, type] of engines) {
    const { browser, page, errors } = await open(type);
    if (!(await page.evaluate(() => !!globalThis.CSS?.highlights && typeof Highlight === "function"))) {
      await browser.close();
      continue;
    }
    await page.evaluate(async () => {
      const { Editor } = await import("/dist/dom/index.js");
      const { decorations } = await import("/dist/decorations/index.js");
      const { find } = await import("/dist/find/index.js");
      const make = (plugins, html) => {
        const element = document.body.appendChild(document.createElement("div"));
        return new Editor({ element, html, plugins });
      };
      const one = decorations();
      const two = decorations();
      window.__marks = {
        one: make([one], "<p>one two three</p>"), a: one.layer("comments"),
        two: make([two], "<p>four five</p>"), b: two.layer("comments"),
        finder: make([find()], "<p>needle hay needle</p>"),
      };
    });
    const painted = (highlight) => page.evaluate((h) => (CSS.highlights.has(h) ? [...CSS.highlights.get(h)].map((r) => r.toString()).sort() : null), highlight);
    const settle = () => page.waitForTimeout(60);
    const is = async (highlight, wanted) => JSON.stringify(await painted(highlight)) === JSON.stringify(wanted);

    const children = await page.evaluate(() => window.__marks.one.element.querySelectorAll("*").length);
    await page.evaluate(() => window.__marks.a.set("c1", { path: [0], offset: 4 }, { path: [0], offset: 7 }));
    await settle();
    check(`${name} (marks) a highlight is drawn over its words, with nothing added to the page`,
      (await is("comments", ["two"])) && (await page.evaluate(() => window.__marks.one.element.querySelectorAll("*").length)) === children, await painted("comments"));

    await page.evaluate(() => { const e = window.__marks.one; e.focus(); e.setSelection({ anchor: { path: [0], offset: 0 }, focus: { path: [0], offset: 0 } }); });
    await page.keyboard.type("zero ");
    await settle();
    check(`${name} (marks) it stays on its words while text is typed before it`, await is("comments", ["two"]), await painted("comments"));

    await page.evaluate(() => { const e = window.__marks.one; e.setSelection({ anchor: { path: [0], offset: 9 }, focus: { path: [0], offset: 12 } }); });
    await page.keyboard.press("Backspace");
    await settle();
    check(`${name} (marks) deleting its words takes the drawing away`, (await painted("comments")) === null, await painted("comments"));
    await page.keyboard.press("ControlOrMeta+z");
    await settle();
    check(`${name} (marks) and undo draws it again`, await is("comments", ["two"]), await painted("comments"));

    await page.evaluate(() => window.__marks.b.set("c1", { path: [0], offset: 0 }, { path: [0], offset: 4 }));
    await settle();
    check(`${name} (marks) two editors share the name, each with its own ranges`, await is("comments", ["four", "two"]), await painted("comments"));
    await page.evaluate(() => window.__marks.one.destroy());
    await settle();
    check(`${name} (marks) destroying one editor leaves the other's highlight`, await is("comments", ["four"]), await painted("comments"));
    await page.evaluate(() => window.__marks.b.delete("c1"));
    await settle();
    check(`${name} (marks) deleting the last one takes the highlight away`, (await painted("comments")) === null, await painted("comments"));

    await page.evaluate(() => { const c = window.__marks.finder.commands; c.run("find.open"); c.run("find.set", { query: "needle" }); });
    await settle();
    check(`${name} (marks) find paints its matches with no interface`, await is("rte-find", ["needle", "needle"]), await painted("rte-find"));
    await page.evaluate(() => window.__marks.finder.commands.run("find.next"));
    await settle();
    check(`${name} (marks) and the one selected under its own name`, (await is("rte-find", ["needle"])) && (await is("rte-find-current", ["needle"])), [await painted("rte-find"), await painted("rte-find-current")]);
    await page.evaluate(() => window.__marks.finder.commands.run("find.close"));
    await settle();
    check(`${name} (marks) closing find takes them away`, (await painted("rte-find")) === null && (await painted("rte-find-current")) === null, [await painted("rte-find"), await painted("rte-find-current")]);

    check(`${name} (marks) no page errors`, errors.length === 0, errors);
    await browser.close();
  }
}
