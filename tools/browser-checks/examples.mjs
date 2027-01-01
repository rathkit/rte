// The live examples of examples/: for every combination of an example's options, the code it shows and the editor it mounts are both run,
// and have to give the same editor. Called from run.mjs with its helpers.
import { readFileSync } from "node:fs";
import { combinations, loadExamples } from "../examples.mjs";
import { importMap, POLICY } from "./recipes.mjs";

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
    theme: root?.getAttribute("data-rte-theme"),
    density: root?.getAttribute("data-rte-density"),
    spacing: root && getComputedStyle(document.querySelector("[role=toolbar] [data-rte-item]")).height,
    link: surface?.querySelector("a") && getComputedStyle(surface.querySelector("a")).color,
  };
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
        await page.waitForTimeout(50);
        return { ready, ...(await page.evaluate(describe)) };
      };
      const seen = new Set();
      const all = combinations(example.options);
      for (current of all) {
        const shown = await read("snippet");
        const mounted = await read("mount");
        seen.add(JSON.stringify(mounted));
        ok(`the code and the editor agree for ${JSON.stringify(current)}`, shown.ready && mounted.ready && JSON.stringify(shown) === JSON.stringify(mounted), { shown, mounted });
      }
      ok("every choice can be seen in the editor", seen.size === all.length, { seen: seen.size, of: all.length });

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
