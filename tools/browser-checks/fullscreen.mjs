// Full screen, print and export (roadmap 6.7) on a real page. Called from run.mjs with its helpers.

export async function fullscreenChecks({ engines, open, check }) {
  for (const [name, type] of engines) {
    const { browser, page, errors } = await open(type);
    const ok = (label, value, detail) => check(`${name} (fullscreen) ${label}`, value, detail);
    await page.goto(new URL("/ui/demo/", page.url()).href);
    await page.waitForFunction("window.__uiReady===true");
    await page.evaluate(async () => {
      const { createEditor } = await import("/dist/standard/index.js");
      const { createStandardUi } = await import("/ui/dist/standard.js");
      const wrap = document.body.appendChild(document.createElement("div"));
      wrap.style.cssText = "width:400px;margin:40px";
      const root = wrap.appendChild(document.createElement("div"));
      root.id = "fs";
      const element = document.createElement("div");
      element.setAttribute("aria-label", "Page");
      const editor = createEditor({ element, html: "<p>words here</p>" });
      window.__fs = { editor, root, ui: createStandardUi(editor, { root, fullscreen: true }) };
      root.scrollIntoView();
    });
    const state = () => page.evaluate(() => {
      const box = window.__fs.root.getBoundingClientRect();
      const button = document.querySelector('#fs [data-rte-item="fullscreen"]');
      return {
        full: Math.abs(box.left) < 2 && Math.abs(box.top) < 2 && Math.abs(box.width - document.documentElement.clientWidth) < 3 && box.height >= window.innerHeight - 3,
        pressed: button?.getAttribute("aria-pressed"), is: window.__fs.ui.fullscreen,
        scroll: document.documentElement.style.overflow, focus: document.activeElement === window.__fs.editor.element,
      };
    });
    let now = await state();
    ok("there is a button, not pressed", now.pressed === "false" && !now.full && now.is === false, now);
    await page.click('#fs [data-rte-item="fullscreen"]');
    now = await state();
    ok("it fills the window, with the page behind held still", now.full && now.pressed === "true" && now.is === true && now.scroll === "hidden", now);
    // A click on the button from a page with nothing focused leaves the focus on the page, not in the editor.
    ok("the click has not moved the focus into the writing area", !now.focus, now);
    await page.keyboard.press("Escape");
    now = await state();
    ok("Escape leaves it right after the click, before anything in the editor has the focus", !now.full && now.pressed === "false" && now.scroll === "" && now.is === false, now);
    await page.keyboard.press("Escape");
    ok("a second Escape does nothing", !(await state()).full);

    await page.evaluate(() => {
      window.__fs.ui.setFullscreen(true);
      const dialog = document.body.appendChild(document.createElement("dialog"));
      dialog.id = "host-dialog";
      dialog.append(document.createElement("button"));
      dialog.showModal();
    });
    await page.keyboard.press("Escape");
    await page.waitForTimeout(50);
    ok("an Escape in a dialog of the page's own closes that dialog only", (await state()).full && (await page.evaluate(() => !document.querySelector("#host-dialog").open)), await state());
    await page.evaluate(() => { document.querySelector("#host-dialog").remove(); window.__fs.editor.focus(); window.__fs.editor.commands.run("selection.all"); });
    await page.click('#fs [data-rte-item="link"]');
    await page.waitForSelector("#fs dialog[open]", { timeout: 5000 }).catch(() => undefined);
    await page.waitForTimeout(80);
    const opened = await page.evaluate(() => !!document.querySelector("#fs dialog[open]"));
    await page.keyboard.press("Escape");
    await page.waitForTimeout(80);
    ok("an Escape in the editor's own dialog closes that dialog only", opened && (await state()).full && (await page.evaluate(() => !document.querySelector("#fs dialog[open]"))), { opened, ...(await state()) });

    await page.evaluate(() => window.__fs.editor.focus());
    await page.keyboard.press("Escape");
    now = await state();
    ok("Escape in the writing area leaves it, and the focus stays", !now.full && now.pressed === "false" && now.scroll === "" && now.focus, now);
    await page.evaluate(() => window.__fs.ui.setFullscreen(true));
    ok("it can be asked for from code", (await state()).full);
    await page.evaluate(() => { window.__fs.editor.commands.run("find.open"); });
    // The find bar's code loads on first use: Escape is pressed once the bar is there to take it.
    await page.waitForSelector("#fs [data-rte-part=findbar]:not([hidden])", { timeout: 5000 }).catch(() => undefined);
    await page.waitForTimeout(80);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(80);
    ok("an Escape that closes something else leaves full screen on", (await state()).full, await state());

    await page.emulateMedia({ media: "print" });
    const printed = await page.evaluate(() => {
      const shown = (part) => { const el = document.querySelector(`#fs [data-rte-part="${part}"]`); return !!el && el.getClientRects().length > 0; };
      return { toolbar: shown("toolbar"), status: shown("status"), content: shown("content"), position: getComputedStyle(window.__fs.root).position };
    });
    ok("printing shows the writing alone, in the flow of the page", !printed.toolbar && !printed.status && printed.content && printed.position === "static", printed);
    await page.emulateMedia({ media: "screen" });

    await page.evaluate(() => window.__fs.ui.destroy());
    ok("destroying the interface gives the page its scrolling back", await page.evaluate(() => document.documentElement.style.overflow === "" && !window.__fs.root.hasAttribute("data-rte-fullscreen")));
    ok("the documented export calls give HTML, text and Markdown", await page.evaluate(async () => {
      const { exportText } = await import("/dist/index.js");
      const { exportMarkdown } = await import("/dist/markdown/index.js");
      const e = window.__fs.editor;
      e.setHtml("<h2>T</h2><p><strong>b</strong></p>");
      return e.getHtml() === "<h2>T</h2><p><strong>b</strong></p>" && exportText(e.doc) === "T\nb" && exportMarkdown(e.doc).trim() === "## T\n\n**b**";
    }));
    ok("no page errors", errors.length === 0, errors);
    await browser.close();
  }
}
