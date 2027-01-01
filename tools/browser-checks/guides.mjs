// What the code of each guide in docs/guides has to do on a page. Run by recipes.mjs, which gives every block its own page.
const html = '<div id="editor" aria-label="Note"></div>';
const after = "window.__editor = editor;";
const getHtml = (page) => page.evaluate(() => window.__editor.getHtml());
const box = "[role=textbox]";

export const guides = {
  "guide-read-only": () => ({
    html: `${html}<button id="next">Next</button>`,
    after,
    then: async ({ page, ok }) => {
      const reach = async () => { await page.evaluate(() => document.activeElement?.blur()); await page.focus("#next"); await page.keyboard.press("Shift+Tab"); return page.evaluate(() => document.activeElement?.getAttribute("role") === "textbox"); };
      const surface = () => page.evaluate((b) => { const e = document.querySelector(b); return { readOnly: e.getAttribute("aria-readonly"), disabled: e.getAttribute("aria-disabled") }; }, box);
      const off = await surface();
      ok("it ends disabled: said so, and not reached with Tab", off.disabled === "true" && !(await reach()), off);
      await page.evaluate(() => { window.__editor.setDisabled(false); });
      await page.click(box);
      await page.keyboard.type("x");
      ok("enabled again, it can be edited, as it was set before", (await getHtml(page)).includes("x") && (await page.evaluate(() => window.__editor.readOnly)) === false, await getHtml(page));
      const before = await getHtml(page);
      await page.evaluate(() => window.__editor.setReadOnly(true));
      const on = await surface();
      const reached = await reach();
      await page.keyboard.type("y");
      ok("read-only is said, reached with Tab, and refuses typing", on.readOnly === "true" && reached && (await getHtml(page)) === before, { on, reached });
      await page.evaluate(() => window.__editor.setHtml("<p>From code</p>"));
      ok("code can still replace the document", (await getHtml(page)) === "<p>From code</p>");
    },
  }),
  "guide-modes": () => ({
    html,
    after,
    then: async ({ page, ok }) => {
      await page.click(box);
      await page.keyboard.press("ControlOrMeta+End");
      await page.keyboard.press("Enter");
      await page.keyboard.type(" you");
      ok("Enter does nothing, and there is no <p>", (await getHtml(page)) === "Hello you", await getHtml(page));
      await page.keyboard.press("ControlOrMeta+a");
      await page.keyboard.press("Delete");
      ok("an empty field is an empty string", (await getHtml(page)) === "", await getHtml(page));
      await page.evaluate(() => window.__editor.setHtml("<h2>One</h2><p>two</p>"));
      ok("blocks are joined with spaces", (await getHtml(page)) === "One two", await getHtml(page));
    },
  }),
  "guide-suggestions": () => ({
    html,
    after,
    routes: { "**/api/people?*": (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify([{ label: "Ada Park", handle: "ada" }, { label: "Ben Ito", handle: "ben" }].filter((p) => p.handle.startsWith(new URL(route.request().url()).searchParams.get("q")))) }) },
    then: async ({ page, ok }) => {
      const list = "[data-rte-suggest] [role=option]";
      await page.click(box);
      await page.keyboard.type("Hi @");
      await page.waitForFunction((l) => document.querySelectorAll(l).length === 2, list, { timeout: 5000 }).catch(() => undefined);
      ok("the trigger opens the list, named for screen readers", (await page.locator(list).count()) === 2 && (await page.getByRole("listbox", { name: "People" }).count()) === 1);
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Enter");
      ok("Down and Enter put the second one in, as a link", (await getHtml(page)).includes('<a href="/people/ben">@ben</a>'), await getHtml(page));
      await page.keyboard.press("ControlOrMeta+z");
      ok("one undo takes it out", !(await getHtml(page)).includes("<a "), await getHtml(page));
      await page.evaluate(() => window.__editor.setHtml("<p></p>"));
      await page.click(box);
      await page.keyboard.type("@a");
      await page.waitForSelector(list, { timeout: 5000 }).catch(() => undefined);
      const open = await page.locator(list).count();
      await page.keyboard.press("Escape");
      await page.keyboard.type("d");
      await page.waitForTimeout(200);
      ok("Escape closes it for this word", open === 1 && !(await page.locator(list).first().isVisible().catch(() => false)), { open });
    },
  }),
  "guide-fonts": () => ({
    html,
    after,
    then: async ({ page, ok }) => {
      const out = (await getHtml(page)).replaceAll("&quot;", "'");
      ok("a listed family and the nearest size are kept, and the other family is dropped", /Georgia, 'Times New Roman', serif/.test(out) && out.includes("font-size: 24px") && !/papyrus/i.test(out) && out.includes("there"), out);
      ok("there are Font and Size menus", await page.evaluate(() => ["font.family", "font.size"].every((c) => window.__editor.ui.items("toolbar.main").some((i) => i.kind === "menu" && i.items.some((x) => x.command === c)))));
    },
  }),
  "guide-footnotes": () => ({
    html: `${html}<button id="add">Footnote</button>`,
    after,
    then: async ({ page, ok }) => {
      await page.click(box);
      await page.keyboard.press("ControlOrMeta+End");
      await page.click("#add");
      await page.keyboard.type("Measured in 2019.");
      const first = await getHtml(page);
      ok("the button adds a reference, and what is typed next is its note", /long<sup data-note="/.test(first) && /<section class="footnotes"[\s\S]*Measured in 2019\./.test(first), first);
      await page.click(`${box} p`, { position: { x: 1, y: 5 } });
      await page.keyboard.press("Home");
      await page.keyboard.press("Control+Alt+f");
      await page.keyboard.type("First.");
      const second = await getHtml(page);
      ok("a reference before it becomes 1, and its note comes first", second.indexOf("First.") < second.indexOf("Measured") && second.indexOf("First.") > 0 && />1<\/a><\/sup>The river/.test(second) && />2<\/a><\/sup>/.test(second), second);
    },
  }),
  "guide-sections": () => ({
    html,
    after,
    then: async ({ page, ok }) => {
      const open = async () => (await getHtml(page)).startsWith("<details open>");
      await page.click(`${box} summary`);
      await page.keyboard.press("Alt+Enter");
      ok("Alt+Enter closes the section, in the document too", !(await open()), await getHtml(page));
      await page.keyboard.press("End");
      await page.keyboard.press("Enter");
      await page.keyboard.type("New first line.");
      ok("Enter in a closed summary opens it at a new first line", (await open()) && (await getHtml(page)).includes("</summary><p>New first line.</p><p>Two to four days.</p>"), await getHtml(page));
      await page.click(`${box} summary`);
      await page.keyboard.press("Home");
      await page.keyboard.press("Backspace");
      const plain = await getHtml(page);
      ok("Backspace at the start of the summary takes the section away and keeps the text", !plain.includes("<details") && plain.includes("Shipping") && plain.includes("Two to four days."), plain);
    },
  }),
};
