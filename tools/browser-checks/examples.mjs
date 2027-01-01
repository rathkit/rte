// The live examples of examples/: for every combination of an example's options, the code it shows and the editor it mounts are both run,
// and have to give the same editor. Called from run.mjs with its helpers.
import { readFileSync } from "node:fs";
import { combinations, loadExamples } from "../examples.mjs";
import { importMap, POLICY } from "./recipes.mjs";

/** A picture of one dot. */
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

const cssAddress = (name) => name.replace(/^@rathkit\/rte-([a-z]+)\//, "/$1/css/");

/** What the reader sees and can do. Ids are left out: they differ between two editors on purpose. */
const describe = () => {
  const surface = document.querySelector("[role=textbox]");
  const root = document.querySelector("[data-rte-theme]");
  const shown = (e) => !!e && e.getClientRects().length > 0;
  return {
    html: surface?.innerHTML.replace(/ id="[^"]*"/g, ""),
    name: surface?.getAttribute("aria-label"),
    editable: surface?.getAttribute("contenteditable"),
    readOnly: surface?.getAttribute("aria-readonly"),
    items: [...document.querySelectorAll("[role=toolbar] [data-rte-item]")].filter(shown).map((e) => `${e.getAttribute("data-rte-item")}${e.disabled || e.getAttribute("aria-disabled") === "true" ? " (off)" : ""}`),
    words: [...document.querySelectorAll("[data-rte-part=status]")].filter(shown).map((e) => e.textContent),
    alert: [...document.querySelectorAll("[role=alert]")].map((e) => [e.textContent, e.hidden]),
    theme: root?.getAttribute("data-rte-theme"),
    density: root?.getAttribute("data-rte-density"),
    spacing: root && getComputedStyle(document.querySelector("[role=toolbar] [data-rte-item]")).height,
    picture: surface?.querySelector("img")?.getAttribute("src"),
    link: surface?.querySelector("a") && getComputedStyle(surface.querySelector("a")).color,
  };
};

/** The part of a mounted example that its snippet does not have: what it says instead of sending, and the list of uploads. */
const describeDemo = () => [...document.querySelectorAll("[data-demo], [data-rte-part=uploads]")].map((e) => e.textContent);

const SAMPLE_BUTTON = "button:text('Try a sample picture')";
/** The picture is in, was too large, or is in the list as refused. (The image dialog has an alert of its own, empty here.) */
const settled = () => !!document.querySelector("[role=textbox] img") || [...document.querySelectorAll("[role=alert]")].some((e) => !e.hidden && e.textContent) || /refused/.test(document.querySelector("[data-rte-part=uploads]")?.textContent ?? "");

/** What only one example has: `show` brings out what its choices change, `snippet` uses the code it shows, `mounted` uses the editor beside it. */
const extra = {
  forms: {
    // The snippet sets the content after the interface is there, and the word count follows a change 150 ms later.
    wait: 250,
    async snippet({ page, ok, go, values }) {
      const posts = [];
      await page.route("**/api/posts", (route) => { posts.push({ type: route.request().headers()["content-type"] ?? "", body: route.request().postData() ?? "" }); return route.fulfill({ status: 204 }); });
      await go(values);
      // The answer has to be back before the page is left, or the browser reports the request as broken off. The page is asked, because the
      // older driver's own `response.finished()` never settles for this answer in Chromium.
      await page.evaluate(() => { const send = window.fetch; window.fetch = (...args) => send(...args).finally(() => { window.__answered = true; }); });
      await page.click("button:text('Send')");
      const answered = await page.waitForFunction(() => window.__answered === true, null, { timeout: 5000 }).then(() => true, () => false);
      ok(`the page gets its answer, for ${JSON.stringify(values)}`, answered);
      const [post] = posts;
      const sent = post?.body.includes("Empty this field");
      const typed = values.send === "json" ? post?.type === "application/json" && !!JSON.parse(post.body) : post?.type.startsWith("multipart/form-data");
      ok(`the code sends the field unless it is disabled, for ${JSON.stringify(values)}`, posts.length === 1 && typed && sent === (values.state !== "disabled"), posts);
      if (values.state !== "on") return;
      await page.click("[role=textbox]");
      await page.keyboard.press("ControlOrMeta+a");
      await page.keyboard.press("Delete");
      await page.click("button:text('Send')");
      await page.waitForTimeout(100);
      ok(`the code sends nothing when the field is empty, and says so, for ${JSON.stringify(values)}`, posts.length === 1 && (await page.isVisible("[role=alert]")) && (await page.evaluate(() => document.activeElement?.getAttribute("role") === "textbox")), posts);
    },
    async mounted({ page, ok, go, values }) {
      await go(values);
      const before = page.url();
      await page.click("button:text('Send')");
      const said = await page.textContent("[data-demo]");
      ok("Send shows what would be sent, and stays on the page", said.startsWith("Sent:") && said.includes("Empty this field") && page.url() === before, said);
      await page.click("[role=textbox]");
      await page.keyboard.press("ControlOrMeta+a");
      await page.keyboard.press("Delete");
      await page.click("button:text('Send')");
      ok("an empty field is not sent, and the message shows", (await page.isVisible("[role=alert]")) && !(await page.textContent("[data-demo]")).startsWith("Sent:"));
    },
  },
  upload: {
    async show(page) {
      await page.click(SAMPLE_BUTTON);
      await page.waitForFunction(settled, null, { timeout: 8000 }).catch(() => undefined);
    },
    async snippet({ page, ok, go, values }) {
      if (values.server !== "stores") return;
      const sent = [];
      const address = "/rte/uploads/0123.png";
      await page.route("**/rte/uploads", (route) => { sent.push(`${route.request().method()} ${route.request().headers()["content-type"]}`); return route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ url: address }) }); });
      await page.route(`**${address}`, (route) => route.fulfill({ contentType: "image/png", body: PNG }));
      await go(values);
      await page.click('#root [data-rte-item="image"]');
      const dialog = "#root dialog[data-rte-dialog=image]";
      await page.waitForSelector(`${dialog} [name=file]`, { state: "attached", timeout: 5000 });
      await page.setInputFiles(`${dialog} [name=file]`, { name: "big.png", mimeType: "image/png", buffer: Buffer.concat([PNG, Buffer.alloc(2_000_000)]) });
      await page.click(`${dialog} button[type=submit]`);
      await page.waitForFunction(settled, null, { timeout: 8000 }).catch(() => undefined);
      const now = await page.evaluate(describe);
      const fits = values.limit === 20;
      ok(`the code ${fits ? "uploads the picture" : "refuses a picture over the limit, and says so"}`, fits ? sent.length === 1 && sent[0] === "POST image/png" && now.picture === address : sent.length === 0 && !now.picture && now.alert.some(([words, hidden]) => words === "That picture is too large." && !hidden), { sent, now });
    },
    async mounted({ page, ok, go, values }) {
      await go({ ...values, server: "fails" });
      await this.show(page);
      const failed = await page.evaluate(describeDemo);
      await page.click("[data-rte-part=uploads] button:text('Try again')");
      await page.waitForSelector("[role=textbox] img", { timeout: 8000 }).catch(() => undefined);
      const now = await page.evaluate(describe);
      ok("a refused picture says why, and goes in when it is tried again", /refused/.test(failed.join()) && now.picture?.startsWith("data:image/png"), { failed, picture: now.picture?.slice(0, 30) });
    },
  },
};

export async function exampleChecks({ engines, open, check }) {
  const examples = await loadExamples();
  for (const [name, type] of engines) {
    for (const { id, file, module: example } of examples) {
      const { browser, page, errors } = await open(type);
      const ok = (label, value, detail) => check(`${name} (example ${id}) ${label}`, value, detail);
      const origin = new URL(page.url()).origin;
      const links = example.styles.map((s) => `<link rel="stylesheet" href="${cssAddress(s)}">`).join("");
      let current;
      const javascript = (body) => (route) => route.fulfill({ contentType: "text/javascript", body: body() });
      const document_ = (body, script) => (route) => route.fulfill({ contentType: "text/html", headers: { "content-security-policy": POLICY }, body: `<!doctype html><meta charset="utf-8"><title>${id}</title><script nonce="recipe" type="importmap">${JSON.stringify(importMap)}</script>${links}<body>${body}<script type="module" src="${script}"></script></body>` });
      await page.route(`${origin}/examples/${id}.js`, javascript(() => readFileSync(file, "utf8")));
      // The style sheets are linked above: a browser does not import them without a bundler.
      await page.route(`${origin}/examples/snippet.js`, javascript(() => `const savedHtml = ${JSON.stringify(example.html)};\n${example.snippet(current).replace(/^import "[^"]*\.css";$/gm, "")}\nwindow.__ready = true;`));
      await page.route(`${origin}/examples/mount.js`, javascript(() => `import * as example from "./${id}.js"; window.__example = example; window.__mounted = await example.mount(document.querySelector("#stage"), ${JSON.stringify(current)}); window.__ready = true;`));
      await page.route(`${origin}/examples/snippet/`, document_(example.markup, "/examples/snippet.js"));
      await page.route(`${origin}/examples/mount/`, document_('<div id="stage"></div>', "/examples/mount.js"));
      const read = async (kind) => {
        await page.goto(`${origin}/examples/${kind}/`);
        const ready = await page.waitForFunction(() => window.__ready, null, { timeout: 15000 }).then(() => true, () => false);
        await page.waitForTimeout(extra[id]?.wait ?? 50);
        return { ready, ...(await page.evaluate(describe)) };
      };
      const seen = new Set();
      const all = combinations(example.options);
      const own = extra[id] ?? {};
      // With an option that only says how the demo behaves, two choices together can show the same thing: each is looked at alone.
      const alone = (values) => Object.keys(values).filter((k) => values[k] !== all[0][k]).length <= 1;
      const apart = example.options.some((o) => o.demo) ? all.filter(alone) : all;
      // What the page asks for after the editor is there. A mounted example sends nothing.
      let asked = [];
      page.on("request", (request) => { if (!request.url().startsWith("data:")) asked.push(`${request.method()} ${request.url()}`); });
      const sentBy = new Set();
      const go = (kind) => async (values) => { current = values; await read(kind); asked = []; };
      for (current of all) {
        const shown = await read("snippet");
        const mounted = await read("mount");
        asked = [];
        if (own.show) await own.show(page);
        for (const a of asked) if (!/\.js$/.test(a)) sentBy.add(a);
        if (apart.includes(current)) seen.add(JSON.stringify([await page.evaluate(describe), await page.evaluate(describeDemo)]));
        ok(`the code and the editor agree for ${JSON.stringify(current)}`, shown.ready && mounted.ready && JSON.stringify(shown) === JSON.stringify(mounted), { shown, mounted });
      }
      ok("every choice can be seen in the editor", seen.size === apart.length, { seen: seen.size, of: apart.length });
      if (own.snippet) for (const values of all) await own.snippet({ page, ok, go: go("snippet"), values });
      if (own.mounted) {
        await own.mounted({ page, ok, go: go("mount"), values: all[0] });
        for (const a of asked) if (!/\.js$/.test(a)) sentBy.add(a);
      }
      ok("the mounted editor sends nothing", sentBy.size === 0, [...sentBy]);

      current = all[0];
      await read("mount");
      await page.click("[role=textbox]");
      await page.keyboard.press("ControlOrMeta+End");
      await page.keyboard.type(" typed");
      const kept = await page.evaluate(async (values) => {
        const stage = document.querySelector("#stage");
        const before = window.__mounted.getHtml();
        window.__mounted.destroy();
        const left = stage.childNodes.length;
        window.__mounted = await window.__example.mount(stage, values, { html: before, scheme: "dark" });
        window.__mounted.setScheme("light");
        return { before, left, after: window.__mounted.getHtml() };
      }, all.at(-1));
      ok("changing an option keeps what was typed, and leaves nothing behind", kept.before.includes("typed") && kept.left === 0 && kept.after === kept.before, kept);
      ok("no page errors", errors.length === 0, errors);
      await browser.close();
    }
  }
}
