// What the page around the editor can do to it: a style reset in a layer before ours, and a document object with a link that would run code.
// Called from run.mjs with its helpers.

export async function hostPageChecks({ engines, open, check }) {
  for (const [name, type] of engines) {
    const { browser, page, errors } = await open(type);
    const ok = (label, value, detail) => check(`${name} (host page) ${label}`, value, detail);
    await page.goto(new URL("/ui/demo/", page.url()).href);
    await page.waitForFunction("window.__uiReady===true");
    await page.evaluate(async () => {
      // First in the document, so its layer comes before every layer of ours.
      const reset = document.createElement("style");
      reset.textContent = "@layer reset { * { margin: 0; padding: 0; } }";
      document.head.prepend(reset);
      const { createEditor } = await import("/dist/standard/index.js");
      const { createStandardUi } = await import("/ui/dist/standard.js");
      const root = document.body.appendChild(document.createElement("div"));
      root.id = "hp";
      const element = document.createElement("div");
      element.setAttribute("aria-label", "Page");
      const editor = createEditor({ element, html: "<p>words here</p>" });
      window.__hp = { editor, ui: createStandardUi(editor, { root }) };
      root.scrollIntoView();
    });
    await page.click("#hp [role=textbox]");
    await page.keyboard.press("ControlOrMeta+a");
    await page.evaluate(() => document.querySelector("#hp [data-rte-item=link]").click());
    await page.waitForSelector("#hp dialog[open]", { timeout: 5000 }).catch(() => undefined);
    const gaps = await page.evaluate(() => {
      const box = document.querySelector("#hp dialog[open]")?.getBoundingClientRect();
      const view = document.documentElement;
      return box && { left: box.left, right: view.clientWidth - box.right, top: box.top, bottom: view.clientHeight - box.bottom };
    });
    ok("a dialog is in the middle when the page resets margins in an earlier layer", !!gaps && gaps.left > 20 && gaps.top > 20 && Math.abs(gaps.left - gaps.right) < 3 && Math.abs(gaps.top - gaps.bottom) < 3, gaps);
    await page.keyboard.press("Escape");
    const links = await page.evaluate(() => {
      const { editor } = window.__hp;
      const text = (word, href) => ({ type: "text", text: word, marks: [{ type: "link", href }] });
      editor.engine.setDocument({ blocks: [{ type: "p", content: [text("bad", " java\nscript:window.__ran = 1"), { type: "text", text: " ", marks: [] }, text("good", "https://example.com/")] }] });
      return { drawn: [...document.querySelectorAll("#hp [role=textbox] a")].map((a) => a.getAttribute("href")), html: editor.getHtml() };
    });
    ok("a link that would run code is drawn and written without its address, and the next one is kept", JSON.stringify(links.drawn) === '[null,"https://example.com/"]' && links.html === '<p>bad <a href="https://example.com/">good</a></p>', links);
    ok("no page errors", errors.length === 0, errors);
    await browser.close();
  }
}
