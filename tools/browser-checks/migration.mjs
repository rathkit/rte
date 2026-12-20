// The sample app in docs/MIGRATION.md, run as it is written there: old markup in a textarea, moved to the editor with the guide's script.
// Called from run.mjs with its helpers, so the checks are counted with the others.
import { readFileSync } from "node:fs";

const guide = readFileSync(new URL("../../docs/MIGRATION.md", import.meta.url), "utf8");
/** The code block whose first line says `sample app: <name>`, without that line. */
const sample = (name) => {
  const m = new RegExp("```(?:html|js)\\n(?:<!-- sample app: " + name + " -->|// sample app: " + name + ")\\n([\\s\\S]*?)```").exec(guide);
  if (!m) throw new Error(`docs/MIGRATION.md has no sample app block named ${name}`);
  return m[1];
};

export async function migrationChecks({ engines, open, check }) {
  const page_html = sample("page");
  const script = sample("script");
  for (const [name, type] of engines) {
    const { browser, page, errors } = await open(type);
    const ok = (label, value, detail) => check(`${name} (migration guide) ${label}`, value, detail);
    await page.evaluate(async ([markup, code]) => {
      document.body.insertAdjacentHTML("beforeend", markup);
      window.__sent = [];
      document.querySelector("#post").addEventListener("submit", (e) => { e.preventDefault(); window.__sent.push(Object.fromEntries(new FormData(e.target))); });
      window.__starting = document.querySelector("#body").value;
      // The guide's own script, with its package name pointing at the built files.
      const source = code.replace('"@rathkit/rte-core/upgrade"', JSON.stringify(`${location.origin}/dist/upgrade/index.js`));
      const url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
      await import(url);
    }, [page_html, script]);
    const run = (fn, arg) => page.evaluate(fn, arg);
    const field = () => run(() => document.querySelector("#body").value);

    ok("the field has the guide's starting markup, and the editor is on the page", await run(() => window.__starting.includes("<center>") && document.querySelector("#body").previousElementSibling.getAttribute("contenteditable") === "true"));
    ok("old markup is gone from the document: no center or font element", await run(() => {
      const w = document.querySelector("#body").previousElementSibling;
      return !w.querySelector("center, font, b") && w.querySelector("strong")?.textContent === "team";
    }));
    ok("the text and the color stay", await run(() => {
      const w = document.querySelector("#body").previousElementSibling;
      return w.textContent === "Hello teamSecond line" && /red/.test(w.querySelector("span")?.getAttribute("style") ?? "");
    }), await run(() => document.querySelector("#body").previousElementSibling.innerHTML));
    ok("the stored value is not touched until something is edited", (await field()) === (await run(() => window.__starting)));

    await run(() => { const w = document.querySelector("#body").previousElementSibling; w.focus(); const r = document.createRange(); r.selectNodeContents(w); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
    await page.keyboard.type(" and more");
    const typed = await field();
    ok("typing changes the field's value", typed.includes("and more") && !/<center|<font|<b>/.test(typed), typed);
    await page.click("button[type=submit]");
    const sent = await run(() => window.__sent.at(-1));
    ok("submitting sends the editor's HTML under the field's name", typeof sent?.body === "string" && sent.body === typed && !/<center|<font/.test(sent.body), sent);

    await run(() => document.querySelector("#post").reset());
    await page.waitForTimeout(50);
    ok("reset goes back to the starting content", (await field()).includes("Hello") && !(await field()).includes("and more"), await field());

    const before = await run(() => window.__sent.length);
    await run(() => { document.querySelector("#body").previousElementSibling.focus(); });
    await page.keyboard.press("Control+A");
    await page.keyboard.press("Delete");
    await page.waitForTimeout(30);
    await page.click("button[type=submit]");
    await page.waitForTimeout(100);
    ok("an empty document stops the submit (the field is required)", (await run(() => window.__sent.length)) === before && (await field()) === "", await field());

    ok("no page errors", errors.length === 0, errors);
    await browser.close();
  }
}
