// The script-tag build (docs/SCRIPT-TAG.md): the one file packages/rte-ui/dist/standalone.js on a page with no import map and no bundler,
// loaded by a script tag with its integrity hash, with the network off. Called from run.mjs with its helpers.
// The file is made with the pinned minifier (tools/build-standalone.mjs): where that is not set up, the checks are skipped with a note, unless RTE_STANDALONE_REQUIRED is set (the CI job that builds the file sets it).
export async function standaloneChecks({ engines, open, check, base }) {
  const probe = await fetch(new URL("/ui/dist/standalone.js", base));
  if (!probe.ok) {
    if (process.env.RTE_STANDALONE_REQUIRED) check("script tag: the file is built (the job sets RTE_STANDALONE_REQUIRED because it builds the file with the pinned minifier)", false, probe.status);
    else console.log("note: dist/standalone.js is not built (RTE_PACK was not set when it was): the script-tag checks are left out");
    return;
  }
  const record = await (await fetch(new URL("/ui/dist/standalone.integrity.json", base))).json();
  for (const [name, type] of engines) {
    const { browser, page, errors, outside } = await open(type);
    const ok = (label, value, detail) => check(`${name} (script tag) ${label}`, value, detail);
    const result = await page.evaluate(async ({ sri }) => {
      const bytes = await (await fetch("/ui/dist/standalone.js")).arrayBuffer();
      const digest = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-384", bytes))));
      document.body.innerHTML = '<form id="sf"><rte-ui theme="light"><rte-editor name="body" label="Body"><p>Hello</p></rte-editor></rte-ui><button>Send</button></form>';
      const load = (src, integrity) => new Promise((resolve) => {
        const s = document.createElement("script");
        s.src = src;
        s.integrity = integrity;
        s.onload = () => resolve("load");
        s.onerror = () => resolve("error");
        document.head.append(s);
      });
      const wrong = await load("/ui/dist/standalone.js?wrong", `sha384-${btoa("x".repeat(48))}`);
      const defined = (n) => !!customElements.get(n);
      const afterWrong = ["rte-editor", "rte-toolbar", "rte-ui"].map(defined);
      const right = await load("/ui/dist/standalone.js", sri);
      const el = document.querySelector("rte-editor");
      await el.whenReady?.();
      return { digest, wrong, afterWrong, right, defined: ["rte-editor", "rte-toolbar", "rte-ui"].map(defined), module: !!document.querySelector('script[type="module"]') };
    }, { sri: record.sri });
    ok("the integrity value in the record is the file's sha384", result.digest === record.sri.replace("sha384-", ""), result);
    ok("a script tag with a wrong integrity is refused, and nothing is defined", result.wrong === "error" && result.afterWrong.every((d) => !d), result);
    ok("with the right integrity it loads as a classic script and defines the three elements", result.right === "load" && result.defined.every(Boolean) && !result.module, result);
    ok("the interface is drawn: a toolbar with buttons", await page.evaluate(() => !!document.querySelector("rte-ui [role=toolbar] button, rte-ui button")));
    await page.evaluate(() => { const w = document.querySelector("rte-editor [contenteditable=true]") ?? document.querySelector("rte-editor"); w.focus(); const r = document.createRange(); r.selectNodeContents(w); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
    await page.keyboard.type(" there");
    const sent = await page.evaluate(() => { let body; const f = document.querySelector("#sf"); f.addEventListener("submit", (e) => { e.preventDefault(); body = new FormData(f).get("body"); }); f.requestSubmit(); return body; });
    ok("typing works and the form submits the document", /Hello.*there/.test(sent ?? ""), sent);
    ok("nothing was fetched from outside the page's own server", outside.length === 0, outside);
    ok("no page errors", errors.length === 0, errors);
    await browser.close();
  }
}
