// Toolbar configuration (roadmap 6.1) on a real page: a chosen layout, hiding by state, one row with a More button when the room
// runs out, a toolbar that stays in view, and the same through the two elements. Called from run.mjs with its helpers.

export async function toolbarChecks({ engines, open, check }) {
  for (const [name, type] of engines) {
    const { browser, page, errors } = await open(type);
    const ok = (label, value, detail) => check(`${name} (toolbar) ${label}`, value, detail);
    await page.goto(new URL("/ui/demo/", page.url()).href);
    await page.waitForFunction("window.__uiReady===true");
    const settle = () => page.waitForTimeout(120);
    const make = (id, width, toolbar) => page.evaluate(async ([key, w, config]) => {
      const { createEditor } = await import("/dist/standard/index.js");
      const { createStandardUi } = await import("/ui/dist/standard.js");
      const root = document.body.appendChild(document.createElement("div"));
      root.id = key;
      root.style.width = `${w}px`;
      const element = document.createElement("div");
      const editor = createEditor({ element, html: "<p>one two three</p>" });
      const visible = config.onlyWithSelection ? (item, snap) => item.id !== config.onlyWithSelection || snap.selection.anchor.offset !== snap.selection.focus.offset : undefined;
      const ui = createStandardUi(editor, { root, toolbar: { ...config, ...(visible ? { visible } : {}) } });
      window.__bars ??= {};
      window.__bars[key] = { editor, ui, root };
    }, [id, width, toolbar]);
    /** The controls of a toolbar a person can see, in order, and the number of rows they make. */
    const seen = (id) => page.evaluate((key) => {
      const bar = document.querySelector(`#${key} [data-rte-part="toolbar"]`);
      const all = [...bar.querySelectorAll("[data-rte-item]")].filter((el) => el.getClientRects().length > 0);
      return {
        ids: all.map((el) => el.getAttribute("data-rte-item")),
        rows: new Set(all.map((el) => Math.round(el.getBoundingClientRect().top / 12))).size,
        separators: [...bar.querySelectorAll('[data-rte-part="separator"]')].filter((el) => el.getClientRects().length > 0).length,
        wide: bar.scrollWidth > bar.clientWidth + 1,
        stops: all.filter((el) => el.tabIndex === 0).length,
      };
    }, id);

    await make("chosen", 700, { layout: "undo redo | bold italic | block", onlyWithSelection: "italic" });
    await settle();
    let bar = await seen("chosen");
    ok("the layout chooses and orders the controls", bar.ids.join(" ") === "undo redo bold block" && bar.separators === 2, bar);
    await page.evaluate(() => { const e = window.__bars.chosen.editor; e.focus(); e.setSelection({ anchor: { path: [0], offset: 0 }, focus: { path: [0], offset: 3 } }); });
    await settle();
    bar = await seen("chosen");
    ok("a hidden control is shown when its state allows", bar.ids.join(" ") === "undo redo bold italic block", bar);
    await page.focus('#chosen [data-rte-item="bold"]');
    await page.keyboard.press("ArrowRight");
    ok("the arrow keys move between what is shown", (await page.evaluate(() => document.activeElement.getAttribute("data-rte-item"))) === "italic");
    ok("with one tab stop", (await seen("chosen")).stops === 1, await seen("chosen"));

    await make("narrow", 320, { overflow: true });
    await settle();
    bar = await seen("narrow");
    ok("with overflow, a narrow toolbar is one row ending in More", bar.rows === 1 && !bar.wide && bar.ids.at(-1) === "more" && bar.ids.length < 12 && bar.stops === 1, bar);
    await page.click('#narrow [data-rte-item="more"]');
    await settle();
    const open_ = await seen("narrow");
    ok("More shows the rest", open_.rows > 1 && open_.ids.length > 25 && (await page.getAttribute('#narrow [data-rte-item="more"]', "aria-expanded")) === "true", open_);
    await page.click('#narrow [data-rte-item="more"]');
    await settle();
    ok("and hides it again", (await seen("narrow")).rows === 1, await seen("narrow"));
    await page.focus('#narrow [data-rte-item="more"]');
    await page.keyboard.press("Home");
    await page.keyboard.press("End");
    ok("End goes to More, not to a control that is put away", (await page.evaluate(() => document.activeElement.getAttribute("data-rte-item"))) === "more");
    await page.evaluate(() => { document.querySelector("#narrow").style.width = "3000px"; });
    await settle();
    bar = await seen("narrow");
    ok("with room for all of it there is no More", !bar.ids.includes("more") && bar.ids.length > 20, bar);

    await make("stuck", 600, { sticky: true });
    await page.evaluate(() => {
      const { editor, root } = window.__bars.stuck;
      editor.setHtml("<p>line</p>".repeat(120));
      root.scrollIntoView();
      window.scrollBy(0, 600);
    });
    await settle();
    ok("a sticky toolbar stays at the top of the window", await page.evaluate(() => {
      const top = document.querySelector('#stuck [data-rte-part="toolbar"]').getBoundingClientRect().top;
      return top >= -1 && top <= 2 && window.__bars.stuck.root.getBoundingClientRect().top < -300;
    }), await page.evaluate(() => document.querySelector('#stuck [data-rte-part="toolbar"]').getBoundingClientRect().top));

    await page.evaluate(async () => {
      (await import("/ui/dist/element.js")).defineUi();
      const box = document.body.appendChild(document.createElement("div"));
      box.innerHTML = '<rte-ui id="styled" layout="bold italic" sticky overflow><rte-editor label="S"></rte-editor></rte-ui>';
    });
    await settle();
    ok("<rte-ui> takes layout, sticky and overflow", await page.evaluate(() => {
      const bar = document.querySelector('#styled [data-rte-part="toolbar"]');
      return [...bar.querySelectorAll("[data-rte-item]")].filter((el) => !el.hidden && el.getAttribute("data-rte-item") !== "more").length === 2
        && bar.hasAttribute("data-rte-sticky") && bar.hasAttribute("data-rte-one-row");
    }), await page.evaluate(() => document.querySelector("#styled")?.innerHTML.slice(0, 300)));

    await page.goto(new URL("/element/demo/", page.url()).href);
    await page.waitForFunction("window.__elementReady===true");
    await page.evaluate(() => {
      const box = document.body.appendChild(document.createElement("div"));
      box.innerHTML = '<rte-toolbar id="tb" for="le" layout="bold | undo"></rte-toolbar><rte-editor id="le" label="L"></rte-editor>';
    });
    await settle();
    const plain = () => page.evaluate(() => [...document.querySelectorAll("#tb [data-rte-item]")].filter((el) => !el.hidden).map((el) => el.getAttribute("data-rte-item")).join(" "));
    ok("<rte-toolbar> takes a layout attribute", (await plain()) === "bold undo", await plain());
    await page.evaluate(() => { document.querySelector("#tb").config = { layout: [["italic"], ["bold"]] }; });
    await settle();
    ok("and a config property, which wins", (await plain()) === "italic bold", await plain());

    ok("no page errors", errors.length === 0, errors);
    await browser.close();
  }
}
