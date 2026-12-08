// The suggestion popup (roadmap 6.6) with real keys and pointer: it opens at the trigger, narrows as one types, is told to
// assistive technology, works by keyboard and mouse, and keeps out of the way otherwise. Called from run.mjs.

export async function suggestChecks({ engines, open, check }) {
  for (const [name, type] of engines) {
    const { browser, page, errors } = await open(type);
    const ok = (label, value, detail) => check(`${name} (suggest) ${label}`, value, detail);
    await page.evaluate(async () => {
      const { createEditor } = await import("/dist/standard/index.js");
      const { suggest } = await import("/dist/suggest/index.js");
      const people = [{ label: "Anna", href: "/p/anna" }, { label: "Andrew" }, { label: "Bo", detail: "away" }];
      const element = document.body.appendChild(document.createElement("div"));
      element.id = "s";
      element.setAttribute("aria-label", "Note");
      window.__s = { calls: [], late: undefined };
      const editor = createEditor({ element, html: "<p></p>", plugins: [
        suggest({ trigger: "@", label: "People", search: (q) => { window.__s.calls.push(q); return people.filter((p) => p.label.toLowerCase().startsWith(q.toLowerCase())); } }),
        suggest({ trigger: "#", label: "Topics", search: (q, signal) => new Promise((done) => setTimeout(() => done(signal.aborted ? [] : [{ label: `topic-${q}` }]), 150)) }),
      ] });
      Object.assign(window.__s, { editor, element });
    });
    const list = () => page.evaluate(() => [...document.querySelectorAll('[role="listbox"]')].filter((el) => el.getClientRects().length > 0)
      .map((el) => ({ label: el.getAttribute("aria-label"), options: [...el.querySelectorAll('[role="option"]')].map((o) => o.textContent), picked: el.querySelector('[aria-selected="true"]')?.textContent })));
    const html = () => page.evaluate(() => window.__s.editor.getHtml());
    const reset = () => page.evaluate(() => { window.__s.editor.setHtml("<p></p>"); window.__s.editor.focus(); });
    const settle = () => page.waitForTimeout(60);

    await reset();
    await page.keyboard.type("hi @");
    await settle();
    let now = await list();
    ok("typing the trigger opens the list", now.length === 1 && now[0].label === "People" && now[0].options.length === 3 && now[0].picked === "Anna", now);
    ok("the writing area names the choice for assistive technology", await page.evaluate(() => {
      const id = window.__s.element.getAttribute("aria-activedescendant");
      return !!id && document.getElementById(id)?.textContent === "Anna" && window.__s.element.hasAttribute("aria-controls");
    }));
    ok("and the number of suggestions is announced", await page.evaluate(() => [...document.querySelectorAll('[role="status"]')].some((el) => el.textContent === "3 suggestions")));
    ok("the list sits by the caret", await page.evaluate(() => {
      const box = document.querySelector('[role="listbox"]').getBoundingClientRect();
      const line = window.__s.element.querySelector("p").getBoundingClientRect();
      return box.top >= line.bottom - 4 && box.top <= line.bottom + 12 && box.left >= line.left && box.left < line.left + 120;
    }));
    await page.keyboard.type("an");
    await settle();
    now = await list();
    ok("typing narrows it", now[0]?.options.join() === "Anna,Andrew", now);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    ok("the arrows move, round and round", (await list())[0]?.picked === "Andrew", await list());
    await page.keyboard.press("Enter");
    await page.keyboard.type("ok");
    ok("Enter puts the choice in place of what was typed", (await html()) === "<p>hi @Andrew ok</p>", await html());
    ok("and closes the list", (await list()).length === 0 && !(await page.evaluate(() => window.__s.element.hasAttribute("aria-activedescendant"))));
    await page.keyboard.press("ControlOrMeta+z");
    await page.keyboard.press("ControlOrMeta+z");
    ok("undo takes the choice back", (await html()).startsWith("<p>hi @an"), await html());

    await reset();
    await page.keyboard.type("@an");
    await settle();
    await page.keyboard.press("Escape");
    await page.keyboard.type("d");
    await settle();
    ok("Escape closes it, and it stays closed for that word", (await list()).length === 0, await list());
    await page.keyboard.press("Enter");
    ok("so Enter is a new paragraph again", (await html()) === "<p>@and</p><p></p>", await html());
    await page.keyboard.type("@zz");
    await settle();
    ok("nothing found shows nothing", (await list()).length === 0, await list());
    await page.keyboard.press("Enter");
    ok("and Enter does what Enter does", (await html()) === "<p>@and</p><p>@zz</p><p></p>", await html());

    await reset();
    await page.keyboard.type("@an");
    await settle();
    await page.click('[role="option"]:has-text("Anna")');
    ok("a click picks, keeping the focus", (await html()).startsWith('<p><a href="/p/anna">@Anna</a>') && (await page.evaluate(() => document.activeElement === window.__s.element)), await html());

    await reset();
    await page.keyboard.type("- item @bo");
    await settle();
    await page.keyboard.press("Tab");
    ok("Tab picks, even in a list", (await html()).startsWith("<ul><li>item @Bo") && !(await html()).includes("<li><ul>"), await html());

    await reset();
    await page.keyboard.type("#ne");
    await page.waitForTimeout(40);
    ok("nothing shows while the answer is on its way", (await list()).length === 0, await list());
    await page.keyboard.type("ws");
    await page.waitForTimeout(400);
    now = await list();
    ok("the answer shown is for what is typed now", now[0]?.label === "Topics" && now[0].options.join() === "topic-news", now);
    await page.evaluate(() => window.__s.element.blur());
    await settle();
    ok("leaving the editor closes it", (await list()).length === 0, await list());

    await reset();
    await page.keyboard.type("@");
    await settle();
    await page.evaluate(() => window.__s.editor.destroy());
    ok("destroying the editor takes it off the page", await page.evaluate(() => document.querySelectorAll('[role="listbox"]').length === 0));

    ok("no page errors", errors.length === 0, errors);
    await browser.close();
  }
}
