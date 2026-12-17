// The lazy parts of the interface (roadmap 3.11), on a real page with the network switched off by run.sh: each part is fetched from the
// local files only when it is first used, and works then. For each of the find bar, the dialogs (and the Image dialog's Upload tab), the
// source view, the shortcuts list, the upload list, and the selection toolbar and context menu, the check says that
//   - nothing was fetched when the interface was made (the selection toolbar and context menu only when asked for),
//   - using it fetches its file and it works, with the focus moving in and coming back to where it was,
//   - an interface destroyed while the part is on its way is left clean: nothing attaches, nothing throws.
// Called from run.mjs with its helpers, so the checks are counted with the others.

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ", "base64");
const PARTS = ["findbar", "dialogs", "image-dialog", "source", "shortcuts", "uploads", "floating"];

export async function lazyChecks({ engines, open, check }) {
  for (const [name, type] of engines) {
    const { browser, page, errors } = await open(type);
    const ok = (label, value, detail) => check(`${name} (lazy) ${label}`, value, detail);
    const fetched = [];
    page.on("request", (r) => { const m = /\/ui\/dist\/([\w-]+)\.js$/.exec(new URL(r.url()).pathname); if (m && PARTS.includes(m[1])) fetched.push(m[1]); });
    // A page of our own with the demo's import map and nothing else, so no part has been loaded before the check starts (the demo
    // makes an interface with the selection toolbar itself).
    await page.goto(new URL("/ui/demo/", page.url()).href);
    await page.waitForFunction("window.__uiReady===true");
    const importMap = await page.evaluate(() => document.querySelector("script[type=importmap]")?.textContent ?? "{}");
    const blank = new URL("/ui/lazy-blank/", page.url()).href;
    await page.route(blank, (route) => route.fulfill({ contentType: "text/html", body: `<!doctype html><meta charset="utf-8"><title>lazy</title><script type="importmap">${importMap}</script><body></body>` }));
    const fresh = async () => { await page.goto(blank); };
    await fresh();
    const make = (floating) => page.evaluate(async (floating) => {
      const { createEditor } = await import("@rathkit/rte-core/standard");
      const { createStandardUi } = await import("/ui/dist/standard.js");
      window.__lz?.ui.destroy();
      window.__lz?.editor.destroy();
      document.getElementById("lz")?.remove();
      const root = document.body.appendChild(document.createElement("div"));
      root.id = "lz";
      const element = document.createElement("div");
      element.setAttribute("aria-label", "Page");
      const editor = createEditor({ element, html: "<p>first words</p><p>second</p>", onWarning: () => undefined, upload: () => new Promise(() => undefined) });
      const ui = createStandardUi(editor, { root, style: { theme: "light" }, ...(floating ? { selectionToolbar: true, contextMenu: true } : {}) });
      window.__lz = { editor, ui, root };
    }, floating);
    let got;
    const settle = () => page.waitForTimeout(250);
    const take = () => fetched.splice(0).sort().join(",");
    const where = () => page.evaluate(() => { const a = document.activeElement; return { part: a?.closest("[data-rte-part]")?.getAttribute("data-rte-part") ?? null, item: a?.getAttribute("data-rte-item") ?? null, inEditor: !!a?.isContentEditable, inDialog: !!a?.closest("dialog") }; });
    const caret = () => page.evaluate(() => { const e = window.__lz.editor; e.focus(); e.setSelection({ anchor: { path: [0], offset: 2 }, focus: { path: [0], offset: 2 } }); });

    // Nothing at creation, without the floating parts.
    take();
    await make(false);
    await settle();
    ok("nothing is fetched when the interface is made", take() === "", fetched);

    // The find bar.
    await caret();
    await page.keyboard.press("ControlOrMeta+f");
    await page.waitForSelector("#lz [data-rte-part=findbar]:not([hidden])", { timeout: 5000 }).catch(() => undefined);
    await settle();
    let now = await where();
    ok("the find key fetches the find bar, and the focus is in its search box", take() === "findbar" && now.part === "find-field", now);
    await page.keyboard.press("Escape");
    await settle();
    ok("Escape closes it and the focus is back in the writing area", (await where()).inEditor === true, await where());

    // A dialog (the link dialog), then the Image dialog with its Upload tab.
    await caret();
    await page.click('#lz [data-rte-item="link"]');
    await page.waitForSelector("#lz dialog[open]", { timeout: 5000 }).catch(() => undefined);
    await settle();
    now = await where();
    ok("a dialog fetches the code that builds dialogs, and the focus is inside it", take() === "dialogs" && now.inDialog === true, now);
    await page.keyboard.press("Escape");
    await settle();
    now = await where();
    ok("Escape closes it and the focus is back on its button", now.item === "link", now);
    await caret();
    await page.click('#lz [data-rte-item="image"]');
    await page.waitForSelector('#lz dialog[data-rte-dialog="image"][open]', { timeout: 5000 }).catch(() => undefined);
    await settle();
    now = await where();
    ok("the Image dialog fetches its Upload tab, and it has the tabs", take() === "image-dialog" && now.inDialog === true && (await page.locator('#lz dialog[data-rte-dialog="image"] [role=tab]').count()) === 2, now);
    await page.keyboard.press("Escape");
    await settle();
    ok("Escape closes it and the focus is back on its button", (await where()).item === "image", await where());

    // The source view.
    await caret();
    await page.click('#lz [data-rte-item="source"]');
    await page.waitForSelector("#lz [data-rte-part=source]:not([hidden])", { timeout: 5000 }).catch(() => undefined);
    await settle();
    now = await where();
    ok("the source button fetches the source view, and the focus is in its text box", take() === "source" && now.part === "source", now);
    await page.keyboard.press("Escape");
    await settle();
    ok("Escape closes it and the focus is back in the writing area", (await where()).inEditor === true, await where());

    // The shortcuts list.
    await caret();
    await page.click('#lz [data-rte-item="shortcuts"]');
    await page.waitForSelector("#lz dialog[data-rte-shortcuts][open]", { timeout: 5000 }).catch(() => undefined);
    await settle();
    now = await where();
    ok("the shortcuts button fetches the list, and the focus is inside it", take() === "shortcuts" && now.inDialog === true, now);
    await page.keyboard.press("Escape");
    await settle();
    ok("Escape closes it and the focus is back on its button", (await where()).item === "shortcuts", await where());

    // The upload list, made when the first file is sent.
    const chooser = page.waitForEvent("filechooser");
    await page.click('#lz [data-rte-item="image-upload"]');
    await (await chooser).setFiles({ name: "cat.png", mimeType: "image/png", buffer: PNG });
    await page.waitForSelector("#lz [data-rte-part=uploads] [data-rte-part=upload]", { timeout: 5000 }).catch(() => undefined);
    await settle();
    ok("sending a file fetches the upload list, and it shows the file", take().split(",").includes("uploads") && (await page.locator("#lz [data-rte-part=uploads]:not([hidden]) [data-rte-part=upload]").count()) === 1, fetched);

    // The selection toolbar and the context menu, fetched at creation when asked for (on a fresh page, where they are not loaded).
    await fresh();
    take();
    await make(true);
    await page.waitForSelector("#lz [data-rte-part=floating]", { state: "attached", timeout: 5000 }).catch(() => undefined);
    await settle();
    ok("with the selection toolbar and the context menu asked for, their code is fetched when the interface is made", (got = take()) === "floating", got);
    await page.evaluate(() => { const e = window.__lz.editor; e.focus(); const n = document.querySelector("#lz [data-rte-part=content] p").lastChild; e.selectDom(n, 0, n, 5); });
    await settle();
    ok("selecting text shows the selection toolbar", await page.evaluate(() => { const b = document.querySelector("#lz [data-rte-part=floating]:not([data-rte-context])"); return !!b && !b.hidden && b.getBoundingClientRect().width > 0; }), "shown");
    await page.keyboard.press("Escape");
    await page.click("#lz [data-rte-part=content] p", { button: "right" });
    await settle();
    now = await page.evaluate(() => { const m = document.querySelector("#lz [data-rte-context]"); return !!m && !m.hidden && m.contains(document.activeElement); });
    ok("a right click opens the context menu with the focus in it", now, now);
    await page.keyboard.press("Escape");
    await settle();
    ok("Escape closes it and the focus is back in the writing area", (await where()).inEditor === true, await where());

    // Destroyed while a part is on its way: nothing attaches and nothing throws. Each starts on a fresh page, where the module has not
    // been loaded yet, so destroy() lands before it arrives.
    const before = errors.length;
    for (const [label, key, leftover] of [
      ["the find bar", "find", "[data-rte-part=findbar]"],
      ["a dialog", "dialog", "dialog"],
      ["the source view", "source", "[data-rte-part=source]"],
      ["the shortcuts list", "shortcuts", "dialog"],
      ["the selection toolbar and context menu", "floating", "[data-rte-part=floating]"],
    ]) {
      await fresh();
      await make(key === "floating");
      await page.evaluate((key) => {
        window.__lz.editor.focus();
        if (key === "find") window.__lz.editor.commands.run("find.open");
        else if (key !== "floating") document.querySelector(`#lz [data-rte-item="${key === "dialog" ? "link" : key}"]`).click();
        window.__lz.ui.destroy();
      }, key);
      await settle();
      ok(`an interface destroyed right after asking for ${label} is left clean`, await page.evaluate((q) => document.querySelectorAll(`#lz ${q}`).length === 0, leftover), label);
    }
    ok("and nothing threw", errors.length === before, errors.slice(before));
    await browser.close();
  }
}
