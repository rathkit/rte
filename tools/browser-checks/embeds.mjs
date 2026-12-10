// Embeds (roadmap 2.13) in the three engines: a card and no request until Load, the frame it loads, the fixed output, insert by
// command and by paste with one Undo back to the link, Backspace and Delete next to it, and hostile frames that must come to nothing.
// The provider is a made-up https host answered by the test itself, so nothing leaves the machine. Called from run.mjs.

export async function embedChecks({ engines, open, check }) {
  const SHAPE = (src, title, extra = "") => `<figure class="rte-embed"><iframe src="${src}" title="${title}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-presentation" allow="" allowfullscreen style="width: 100%; aspect-ratio: 16 / 9; border: 0;"></iframe>${extra}</figure>`;
  for (const [name, type] of engines) {
    const { browser, page, outside, errors } = await open(type);
    const ok = (label, value, detail) => check(`${name} (embeds) ${label}`, value, detail);
    const seen = [];
    page.on("request", (r) => { if (r.url().startsWith("https://embed.test/")) seen.push(r.url()); });
    await page.route("https://embed.test/**", (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><p>player</p>" }));
    const make = (live) => page.evaluate(async (live) => {
      const { createEditor } = await import("/dist/standard/index.js");
      const { embeds } = await import("/dist/embeds/index.js");
      window.__e?.editor.destroy();
      window.__e?.element.remove();
      const element = document.body.appendChild(document.createElement("div"));
      element.setAttribute("aria-label", "Embeds");
      window.__pwned = undefined;
      const editor = createEditor({ element, html: "<p>before</p>", plugins: [embeds({ providers: [{ name: "Test", hosts: ["embed.test"] }], live })] });
      window.__e = { editor, element };
    }, live);
    const html = () => page.evaluate(() => window.__e.editor.getHtml());
    const cards = () => page.evaluate(() => ({ cards: window.__e.element.querySelectorAll("figure.rte-embed").length, frames: window.__e.element.querySelectorAll("iframe").length }));
    const settle = () => page.waitForTimeout(150);

    await make(false);
    // --- the card: nothing is asked of the provider until a person asks
    await page.evaluate(() => window.__e.editor.setHtml(`<p>a</p><figure class="rte-embed"><iframe src="https://embed.test/v/1" title="Talk"></iframe><figcaption>Why</figcaption></figure><p>b</p>`));
    await settle();
    ok("a card is drawn, not the frame", JSON.stringify(await cards()) === '{"cards":1,"frames":0}', await cards());
    ok("no request goes to the provider while the card shows", seen.length === 0 && outside.length === 0, { seen, outside });
    const card = await page.evaluate(() => { const c = window.__e.element.querySelector("figure.rte-embed"); return { label: c.getAttribute("aria-label"), role: c.getAttribute("role"), editable: c.getAttribute("contenteditable"), button: c.querySelector("button")?.textContent, text: c.textContent }; });
    ok("the card has a name and a role for screen readers", card.label === "Embedded content from embed.test: Talk" && card.role === "group" && card.editable === "false" && card.button === "Load", card);
    ok("it shows the title, the host and the caption", /Talk/.test(card.text) && /embed\.test/.test(card.text) && /Why/.test(card.text), card.text);
    ok("the document writes the fixed shape and nothing else", (await html()) === `<p>a</p>${SHAPE("https://embed.test/v/1", "Talk", "<figcaption>Why</figcaption>")}<p>b</p>`, await html());
    // --- Load
    await page.evaluate(() => window.__e.element.querySelector("[data-rte-load]").click());
    await settle();
    const framed = await page.evaluate(() => { const f = window.__e.element.querySelector("iframe"); return f ? { src: f.getAttribute("src"), sandbox: f.getAttribute("sandbox"), title: f.getAttribute("title"), referrer: f.getAttribute("referrerpolicy"), caption: !!window.__e.element.querySelector("figcaption"), button: !!window.__e.element.querySelector("[data-rte-load]") } : null; });
    ok("Load puts the frame in, sandboxed, with its title and a strict referrer policy", framed?.src === "https://embed.test/v/1" && framed.sandbox === "allow-scripts allow-same-origin allow-presentation" && /Talk/.test(framed.title) && framed.referrer === "strict-origin-when-cross-origin" && framed.caption && !framed.button, framed);
    for (let waited = 0; seen.length === 0 && waited < 5000; waited += 100) await page.waitForTimeout(100); // the frame asks in its own time
    ok("and only then does the provider get a request", seen.length >= 1, seen);
    ok("the document is the same after Load", (await html()) === `<p>a</p>${SHAPE("https://embed.test/v/1", "Talk", "<figcaption>Why</figcaption>")}<p>b</p>`, await html());
    // --- typing elsewhere keeps the frame, and Backspace after it removes it
    await page.evaluate(() => { const ed = window.__e.editor; ed.focus(); ed.setSelection({ anchor: { path: [2], offset: 0 }, focus: { path: [2], offset: 0 } }); });
    await page.keyboard.press("Backspace");
    ok("Backspace at the start of the paragraph after an embed removes it", (await html()) === "<p>a</p><p>b</p>" && (await cards()).cards === 0, await html());
    await page.evaluate(() => window.__e.editor.commands.run("history.undo"));
    ok("Undo brings it back as a card", (await cards()).cards === 1 && (await html()).includes("<iframe"), await cards());
    await page.evaluate(() => window.__e.editor.commands.run("history.redo"));
    ok("and Redo takes it away again", (await cards()).cards === 0, await cards());
    await page.evaluate(() => { const ed = window.__e.editor; ed.setHtml(`<p>a</p><figure class="rte-embed"><iframe src="https://embed.test/v/1" title="Talk"></iframe></figure><p>b</p>`); ed.focus(); ed.setSelection({ anchor: { path: [0], offset: 1 }, focus: { path: [0], offset: 1 } }); });
    await page.keyboard.press("Delete");
    ok("Delete at the end of the text before an embed removes it", (await cards()).cards === 0, await html());
    // --- insert by command: one undo step, the caret after it
    await page.evaluate(() => { const ed = window.__e.editor; ed.setHtml("<p>one</p><p>two</p>"); ed.focus(); ed.setSelection({ anchor: { path: [0], offset: 3 }, focus: { path: [0], offset: 3 } }); });
    ok("the command refuses an address that is not approved", await page.evaluate(() => window.__e.editor.commands.run("embed.insert", { url: "https://evil.test/v", title: "x" })) === false);
    await page.evaluate(() => window.__e.editor.commands.run("embed.insert", { url: "https://embed.test/v/2", title: "Clip", ratio: "4:3" }));
    ok("insert puts a card between the paragraphs", (await cards()).cards === 1 && (await page.evaluate(() => [...window.__e.element.children].map((n) => n.tagName)).then((t) => t.join())) === "P,FIGURE,P,P", await html());
    await page.keyboard.type("x");
    ok("the caret is in the paragraph after it", (await html()).includes("</figure><p>x</p><p>two</p>"), await html());
    // --- paste: a link first, then an embed, and one Undo gives the link
    const paste = (text, htmlText) => page.evaluate(([t, h]) => {
      const data = new DataTransfer();
      if (t) data.setData("text/plain", t);
      if (h) data.setData("text/html", h);
      const event = new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true });
      // Some engines leave the data out of a made event; it is put on by hand there.
      if (!event.clipboardData?.types.length) Object.defineProperty(event, "clipboardData", { value: data });
      window.__e.element.dispatchEvent(event);
    }, [text, htmlText]);
    await page.evaluate(() => { const ed = window.__e.editor; ed.setHtml("<p>one</p><p></p>"); ed.focus(); ed.setSelection({ anchor: { path: [1], offset: 0 }, focus: { path: [1], offset: 0 } }); });
    await paste("https://embed.test/watch/9");
    await settle();
    ok("an approved address pasted into an empty paragraph becomes an embed", (await cards()).cards === 1 && (await html()).includes('src="https://embed.test/watch/9"'), await html());
    await page.evaluate(() => window.__e.editor.commands.run("history.undo"));
    ok("one Undo gives the link", (await cards()).cards === 0 && (await html()).includes('<a href="https://embed.test/watch/9">'), await html());
    await page.evaluate(() => { const ed = window.__e.editor; ed.setHtml("<p>one</p>"); ed.focus(); ed.setSelection({ anchor: { path: [0], offset: 3 }, focus: { path: [0], offset: 3 } }); });
    await paste("https://embed.test/watch/9");
    await settle();
    ok("pasted into text it stays a link", (await cards()).cards === 0, await html());
    await page.evaluate(() => { const ed = window.__e.editor; ed.setHtml("<p></p>"); ed.focus(); });
    await paste("https://evil.test/v/9");
    await settle();
    ok("an address from no provider is pasted as before", (await cards()).cards === 0 && (await html()).includes("evil.test"), await html());
    // --- copy and paste of an embed inside the editor
    await page.evaluate(() => { const ed = window.__e.editor; ed.setHtml("<p></p>"); ed.focus(); });
    await paste("", SHAPE("https://embed.test/v/3", "Copied"));
    await settle();
    ok("the markup the editor wrote pastes back as an embed", (await cards()).cards === 1 && (await html()).includes('title="Copied"'), await html());
    // --- keys while the focus is on the Load button belong to the button
    const cardDoc = `<p>a</p><figure class="rte-embed"><iframe src="https://embed.test/v/1" title="Talk"></iframe></figure><p>b</p>`;
    const focusLoad = async () => {
      await page.evaluate((h) => { const ed = window.__e.editor; ed.setHtml(h); ed.focus(); ed.setSelection({ anchor: { path: [2], offset: 1 }, focus: { path: [2], offset: 1 } }); }, cardDoc);
      await settle();
      await page.evaluate(() => window.__e.element.querySelector("[data-rte-load]").focus());
    };
    await focusLoad();
    const before = await html();
    for (const key of ["x", "Backspace", "Delete", "Enter!", "ArrowLeft", "Control+b"]) {
      if (key === "Enter!") continue;
      await page.keyboard.press(key);
    }
    ok("typing and editing keys with the focus on Load change nothing", (await html()) === before && (await cards()).frames === 0, await html());
    await page.keyboard.press("Enter");
    await settle();
    ok("Enter on Load loads the frame and leaves the document as it was", (await cards()).frames === 1 && (await html()) === before, { cards: await cards(), html: await html() });
    await focusLoad();
    await page.keyboard.press("Space");
    await settle();
    ok("so does Space", (await cards()).frames === 1 && (await html()) === before, { cards: await cards(), html: await html() });
    // --- a document handed to the editor at the start is repaired before anything is edited
    const started = await page.evaluate(async () => {
      const { createEditor } = await import("/dist/standard/index.js");
      const { embeds } = await import("/dist/embeds/index.js");
      const element = document.body.appendChild(document.createElement("div"));
      element.setAttribute("aria-label", "Started");
      const html = '<p>a</p><iframe src="https://evil.test/v"></iframe><blockquote><p>q</p><figure class="rte-embed"><iframe src="https://embed.test/v/7" title="Seven"></iframe></figure></blockquote>';
      const editor = createEditor({ element, html, plugins: [embeds({ providers: [{ name: "Test", hosts: ["embed.test"] }] })] });
      const out = editor.getHtml();
      editor.destroy();
      element.remove();
      return out;
    });
    ok("a document loaded with the editor has the frame that is not approved gone, and the approved one lifted out, before any edit", !started.includes("evil.test") && started.indexOf("</blockquote>") < started.indexOf("embed.test/v/7"), started);
    // --- Escape on a card gives the focus back to the editor
    await focusLoad();
    await page.keyboard.press("Escape");
    ok("Escape on a card returns the focus to the editor", await page.evaluate(() => document.activeElement === window.__e.element), await page.evaluate(() => document.activeElement?.tagName));
    // --- live: the frame is there without asking
    await make(true);
    await page.evaluate(() => window.__e.editor.setHtml(`<figure class="rte-embed"><iframe src="https://embed.test/v/1" title="Talk"></iframe></figure><p></p>`));
    await settle();
    ok("with live the frame shows while editing", (await cards()).frames === 1, await cards());
    // --- hostile frames
    await make(false);
    seen.length = 0;
    await page.evaluate(() => window.__e.editor.setHtml([
      '<iframe src="https://evil.test/v"></iframe>',
      '<iframe src="javascript:window.__pwned=1"></iframe>',
      '<iframe srcdoc="<script>parent.__pwned=1</script>"></iframe>',
      '<iframe src="https://embed.test.evil.test/v"></iframe>',
      '<iframe src="http://embed.test/v"></iframe>',
      '<iframe src="https://user:pw@embed.test/v"></iframe>',
      '<figure class="rte-embed"><iframe src="data:text/html,<script>parent.__pwned=1</script>"></iframe></figure>',
      '<blockquote><iframe src="https://embed.test/v/1" title="nested"></iframe></blockquote>',
      '<object data="https://embed.test/v/1"></object><embed src="https://embed.test/v/1">',
      "<p>text</p>",
    ].join("")));
    await settle();
    const after = await page.evaluate(() => ({ iframes: document.querySelectorAll("iframe").length, objects: document.querySelectorAll("object, embed").length, pwned: window.__pwned, html: window.__e.editor.getHtml() }));
    ok("frames that are not approved come to nothing, and the approved one that was inside a quote comes out of it as a card", after.iframes === 0 && after.objects === 0 && (after.html.match(/<iframe/g) ?? []).length === 1 && after.html.startsWith('<figure class="rte-embed"><iframe src="https://embed.test/v/1" title="nested"') && !/evil|srcdoc|pwned/.test(after.html) && after.pwned === undefined, after);
    ok("and no request left the page or went to the provider", seen.length === 0 && outside.length === 0, { seen, outside });
    ok("no page errors (embeds)", errors.length === 0, errors);
    await browser.close();
  }
}
