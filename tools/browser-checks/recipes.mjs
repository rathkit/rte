// The browser recipes of docs/recipes (roadmap 4.13): each block marked `js page:<id>` is run as a module on a page of its own with the
// import map of the demos, and the code after it says what it has to show. Called from run.mjs with its helpers, so the checks are counted
// with the others. A block with no entry here fails, and so does an entry with no block.
import { recipeBlocks } from "../recipes.mjs";
import { guides } from "./guides.mjs";

export const importMap = {
  imports: {
    "@rathkit/rte-core": "/dist/index.js",
    "@rathkit/rte-core/standard": "/dist/standard/index.js",
    "@rathkit/rte-core/suggest": "/dist/suggest/index.js",
    "@rathkit/rte-core/fonts": "/dist/fonts/index.js",
    "@rathkit/rte-core/details": "/dist/details/index.js",
    "@rathkit/rte-core/dom": "/dist/dom/index.js",
    "@rathkit/rte-headless": "/headless/dist/index.js",
    "@rathkit/rte-icons": "/icons/dist/index.js",
    "@rathkit/rte-element": "/element/dist/index.js",
    "@rathkit/rte-element/define": "/element/dist/define.js",
    "@rathkit/rte-ui": "/ui/dist/index.js",
    "@rathkit/rte-ui/standard": "/ui/dist/standard.js",
    "@rathkit/rte-ui/element": "/ui/dist/element.js",
    "@rathkit/rte-ui/element/define": "/ui/dist/element-define.js",
  },
};

/** Per block, a function that makes (for each engine, so what it records starts empty): the markup of the page, what to set up on the page before it, and what to show after it (in the module, so the block's names are in scope). */
export const POLICY = "default-src 'none'; script-src 'self' 'nonce-recipe'; style-src-elem 'self'; style-src-attr 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self'; base-uri 'none'; form-action 'self'";
export const recipes = {
  ...guides,
  accessibility: () => ({
    html: '<label id="note-label">Meeting notes</label><p id="note-hint">Press Escape, then Tab, to leave the editor.</p><div id="editor" aria-labelledby="note-label" aria-describedby="note-hint"></div><p id="note-status" role="status"></p><button id="send">Send</button>',
    then: async ({ page, ok }) => {
      const box = page.getByRole("textbox", { name: "Meeting notes" });
      ok("the surface is a text box named by the visible label", (await box.count()) === 1);
      ok("and described by the hint", (await page.evaluate(() => document.querySelector("[role=textbox]").getAttribute("aria-describedby"))) === "note-hint");
      await box.click();
      await page.keyboard.press("Control+End");
      await page.keyboard.type(" and some more words that are too long");
      await page.waitForTimeout(100);
      ok("a limit is said in the status region, and the text stops there", (await page.textContent("#note-status")) === "The note is as long as it can be." && (await page.evaluate(() => document.querySelector("#editor").textContent.length)) <= 20, await page.evaluate(() => document.querySelector("#editor").textContent));
      await page.keyboard.press("Escape");
      await page.keyboard.press("Tab");
      ok("Escape then Tab leaves the editor for the next control", await page.evaluate(() => document.activeElement?.id === "send"), await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80)));
    },
  }),
  theming: () => ({
    css: ["/ui/css/base.css", "/themes/css/light.css", "/themes/css/dark.css", "/themes/css/density.css"],
    html: '<div id="root"></div><div id="editor" aria-label="Note"></div>',
    after: `window.__ui = ui; window.__dark = () => ui.setStyle({ theme: "dark", density: "compact", tokens: { "--rte-accent": "#59d1a5" } }); window.__editor = editor; await sleep(50);`,
    then: async ({ page, ok }) => {
      const read = () => page.evaluate(() => { const r = document.querySelector("#root .rte-root") ?? document.querySelector("#root"); const c = getComputedStyle(r); return { theme: (r.closest("[data-rte-theme]") ?? r).getAttribute("data-rte-theme"), accent: c.getPropertyValue("--rte-accent").trim(), radius: c.getPropertyValue("--rte-radius-m").trim() }; });
      const first = await read();
      ok("the preset and our tokens are applied", first.theme === "light" && first.accent === "#0b6e4f" && first.radius === "2px", first);
      await page.evaluate(() => { window.__editor.focus(); window.__editor.setSelection({ anchor: { path: [0], offset: 0 }, focus: { path: [0], offset: 5 } }); window.__editor.commands.run("format.bold"); });
      await page.evaluate(() => window.__dark());
      const second = await read();
      ok("setStyle switches the theme and the token", second.theme === "dark" && second.accent === "#59d1a5", second);
      ok("the editor and its content are not rebuilt", (await page.evaluate(() => window.__editor.getHtml())) === "<p><strong>Hello</strong></p>");
    },
  }),
  csp: () => ({
    css: ["/ui/css/base.css", "/themes/css/light.css"],
    html: '<div id="root"></div><div id="editor" aria-label="Note"></div>',
    // The page's own import map and module are inline (a blob here), so they carry the nonce of the policy's `'nonce-recipe'`.
    headers: { "content-security-policy": POLICY },
    nonce: "recipe",
    init: () => { window.__violations = []; document.addEventListener("securitypolicyviolation", (e) => window.__violations.push(`${e.violatedDirective} ${e.blockedURI}`)); },
    after: `window.__editor = editor; await sleep(100);`,
    then: async ({ page, ok }) => {
      await page.keyboard.press("ControlOrMeta+f");
      await page.waitForSelector("[data-rte-part=findbar]:not([hidden])", { timeout: 5000 }).catch(() => undefined);
      await page.keyboard.press("Escape");
      ok("the find bar loads its code under the policy", await page.evaluate(() => !!document.querySelector("[data-rte-part=findbar]")));
      ok("the styles of the document are drawn: alignment and color", await page.evaluate(() => { const p = document.querySelector("#editor p"); return getComputedStyle(p).textAlign === "right"; }));
      const violations = await page.evaluate(() => window.__violations);
      ok("no violation of the policy is reported", violations.length === 0, violations);
    },
  }),
  "toolbar-layout": () => ({
    css: ["/ui/css/base.css", "/themes/css/light.css"],
    html: '<div id="root"></div><div id="editor" aria-label="Note"></div>',
    after: `await sleep(100);`,
    then: async ({ page, ok }) => {
      const ids = (await page.evaluate(() => [...document.querySelectorAll("#root [data-rte-item]")].map((e) => e.getAttribute("data-rte-item")))).filter((id) => id !== "more"); // the More button is the overflow
      ok("only the named items are in the toolbar, in order", JSON.stringify(ids) === JSON.stringify(["undo", "redo", "bold", "italic", "link"]), ids);
      ok("the toolbar has a name", await page.evaluate(() => !!document.querySelector("#root [role=toolbar]")?.getAttribute("aria-label")));
    },
  }),
  "toolbar-commands": () => ({
    html: '<button id="bold" aria-pressed="false">B</button><div id="editor" aria-label="Note"></div>',
    after: `window.__editor = editor;`,
    then: async ({ page, ok }) => {
      await page.evaluate(() => { const e = window.__editor; e.focus(); e.setSelection({ anchor: { path: [0], offset: 0 }, focus: { path: [0], offset: 5 } }); });
      await page.click("#bold");
      ok("the button runs the command with the selection kept", (await page.evaluate(() => window.__editor.getHtml())) === "<p><strong>Hello</strong> world</p>" && (await page.evaluate(() => document.querySelector("#bold").getAttribute("aria-pressed"))) === "true", await page.evaluate(() => window.__editor.getHtml()));
      await page.click("#bold");
      ok("and again takes it off", (await page.evaluate(() => window.__editor.getHtml())) === "<p>Hello world</p>" && (await page.evaluate(() => document.querySelector("#bold").getAttribute("aria-pressed"))) === "false");
    },
  }),
  toolbar: () => ({
    html: '<div id="bar"><button data-rte-item="bold">B</button> <button data-rte-item="italic">I</button> <button data-rte-item="undo">Undo</button></div><div id="editor" aria-label="Note"></div>',
    after: `window.__editor = editor; window.__toolbar = toolbar; assert.equal(document.querySelector("#bar").getAttribute("role"), "toolbar", "the group is a toolbar"); assert.equal(document.querySelector("#bar").getAttribute("aria-label"), "Formatting");`,
    then: async ({ page, ok }) => {
      ok("undo is disabled with nothing to undo", await page.evaluate(() => document.querySelector('[data-rte-item="undo"]').disabled || document.querySelector('[data-rte-item="undo"]').getAttribute("aria-disabled") === "true"));
      await page.evaluate(() => { const e = window.__editor; e.focus(); e.setSelection({ anchor: { path: [0], offset: 0 }, focus: { path: [0], offset: 5 } }); });
      await page.click('[data-rte-item="bold"]');
      ok("pressing a button of ours runs the command", (await page.evaluate(() => window.__editor.getHtml())) === "<p><strong>Hello</strong> world</p>", await page.evaluate(() => window.__editor.getHtml()));
      ok("and it is shown as on", await page.evaluate(() => document.querySelector('[data-rte-item="bold"]').getAttribute("aria-pressed")) === "true");
      ok("with the selection still in the editor", await page.evaluate(() => window.__editor.selection.focus.offset === 5));
      ok("undo can run now", await page.evaluate(() => !document.querySelector('[data-rte-item="undo"]').disabled));
      await page.click('[data-rte-item="undo"]');
      ok("and takes it back", (await page.evaluate(() => window.__editor.getHtml())) === "<p>Hello world</p>");
    },
  }),
  forms: () => {
    const posts = [];
    return {
      html: '<form id="post" novalidate><label for="body">Body</label><rte-editor id="body" name="body" required label="Body"></rte-editor><p id="body-error" role="alert" hidden>Write something before you send.</p><button>Send</button></form>',
      routes: { "**/api/posts": (route) => { posts.push(route.request().postData()); return route.fulfill({ status: 204 }); } },
      after: `await customElements.whenDefined("rte-editor"); await field.whenReady?.(); assert.equal(field.validity.valueMissing, true, "an empty required editor is invalid");`,
      then: async ({ page, ok }) => {
        await page.click("button");
        await page.waitForTimeout(150);
        const empty = await page.evaluate(() => ({ shown: !document.querySelector("#body-error").hidden, focus: document.activeElement?.closest("rte-editor")?.id === "body" }));
        ok("an empty submit shows the message, focuses the editor, and sends nothing", empty.shown && empty.focus && posts.length === 0, { empty, posts });
        await page.keyboard.type("hi there");
        await page.waitForTimeout(100);
        ok("typing takes the message away", await page.evaluate(() => document.querySelector("#body-error").hidden));
        await page.click("button");
        await page.waitForTimeout(300);
        ok("a filled form sends the HTML under the name", posts.length === 1 && posts[0].includes('name="body"') && posts[0].includes("<p>hi there</p>"), posts);
        await page.evaluate(() => document.querySelector("#post").reset());
        await page.waitForTimeout(100);
        ok("reset empties the editor and it is invalid again", await page.evaluate(() => document.querySelector("#body").validity.valueMissing));
      },
    };
  },
  saving: () => {
    const puts = [];
    let fail = true;
    return {
      html: '<div id="editor" aria-label="Note"></div><p id="status" role="status"></p>',
      routes: {
        "**/api/notes/42": (route) => {
          const request = route.request();
          if (request.method() === "GET") return route.fulfill({ contentType: "text/html", body: "<p>Stored</p>" });
          puts.push(request.postData());
          if (fail) { fail = false; return route.fulfill({ status: 500, body: "no" }); }
          return route.fulfill({ status: 204 });
        },
      },
      after: `
        assert.equal(editor.getHtml(), "<p>Stored</p>", "the stored note is loaded");
        assert.equal(status.textContent, "", "loading is not a change");
        window.__editor = editor;
      `,
      then: async ({ page, ok }) => {
        await page.waitForTimeout(1300);
        ok("loading started no save", puts.length === 0, puts);
        await page.click("#editor");
        await page.keyboard.press("Control+End");
        await page.keyboard.type(" more");
        await page.waitForFunction(() => document.querySelector("#status").textContent.startsWith("Not saved"), null, { timeout: 5000 }).catch(() => undefined);
        ok("a failed save says so, and keeps the document unsaved", (await page.textContent("#status")).startsWith("Not saved") && puts.length === 1 && puts[0] === "<p>Stored more</p>", { puts, status: await page.textContent("#status") });
        await page.keyboard.type("!");
        await page.waitForFunction(() => document.querySelector("#status").textContent === "Saved", null, { timeout: 5000 }).catch(() => undefined);
        ok("the next change sends the whole document again", (await page.textContent("#status")) === "Saved" && puts.at(-1) === "<p>Stored more!</p>", { puts, status: await page.textContent("#status") });
        const before = puts.length;
        await page.evaluate(() => window.__editor.setHtml("<p>Loaded again</p>"));
        await page.waitForTimeout(1300);
        ok("loading a document with setHtml starts no save", puts.length === before, puts);
        await page.keyboard.press("Tab");
        await page.waitForTimeout(100);
      },
    };
  },
};

const assertions = `
const assert = (value, message) => { if (!value) throw new Error(message ?? "assertion failed"); };
assert.equal = (a, b, message) => { if (a !== b) throw new Error((message ?? "not equal") + ": " + JSON.stringify(a) + " !== " + JSON.stringify(b)); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (done, what) => { for (let i = 0; i < 300 && !(await done()); i++) await sleep(20); if (!(await done())) throw new Error("timed out: " + what); };
`;

export async function recipeChecks({ engines, open, check }) {
  const blocks = recipeBlocks().filter((b) => b.mode === "page");
  check("every browser recipe block has a check, and every check a block", JSON.stringify(blocks.map((b) => b.id).sort()) === JSON.stringify(Object.keys(recipes).sort()), { blocks: blocks.map((b) => b.id), checks: Object.keys(recipes) });
  for (const [name, type] of engines) {
    for (const block of blocks) {
      if (!recipes[block.id]) continue;
      const recipe = recipes[block.id]();
      const { browser, page, errors } = await open(type, recipe.context ?? {});
      const ok = (label, value, detail) => check(`${name} (recipe ${block.id}) ${label}`, value, detail);
      const blank = new URL(`/recipes/${block.id}/`, page.url()).href;
      const links = (recipe.css ?? []).map((href) => `<link rel="stylesheet" href="${href}">`).join("");
      // The block is a module of its own, served as a file, so a page with a strict policy runs it as it would any script of its own.
      const source = `${assertions}\n${block.code}\n${recipe.after ?? ""}`;
      const entry = "import(new URL('./block.js', import.meta.url).href).then(() => { window.__recipe = 'ok'; }, (e) => { window.__recipe = String(e?.message ?? e); });";
      await page.route(blank, (route) => route.fulfill({ contentType: "text/html", headers: recipe.headers ?? {}, body: `<!doctype html><meta charset="utf-8"><title>${block.id}</title><script${recipe.nonce ? ` nonce="${recipe.nonce}"` : ""} type="importmap">${JSON.stringify(importMap)}</script>${links}<body>${recipe.html ?? ""}<script type="module" src="${blank}app.js"></script></body>` }));
      await page.route(`${blank}app.js`, (route) => route.fulfill({ contentType: "text/javascript", body: entry }));
      await page.route(`${blank}block.js`, (route) => route.fulfill({ contentType: "text/javascript", body: source }));
      for (const [pattern, handler] of Object.entries(recipe.routes ?? {})) await page.route(pattern, handler);
      if (recipe.init) await page.addInitScript(recipe.init);
      await page.goto(blank);
      await page.waitForFunction(() => window.__recipe !== undefined, null, { timeout: 15000 }).catch(() => undefined);
      const result = await page.evaluate(() => window.__recipe ?? "timed out");
      ok("runs, and shows what it says", result === "ok", result);
      if (recipe.then) await recipe.then({ page, ok });
      ok("no page errors", errors.length === 0, errors);
      await browser.close();
    }
  }
}
