// Code blocks (roadmap 2.4) and collapsible sections (2.9) in real browsers: highlighting that leaves the page's text and the saved HTML
// alone, Tab in code, the language picker in the styled toolbar, and the summary of a section with the mouse and the keyboard. Called from
// run.mjs with its helpers, so the checks are counted with the others.

export async function blockChecks({ engines, open, check }) {
  for (const [name, type] of engines) {
    const { browser, page, html, reset, errors } = await open(type);
    await page.evaluate(async () => {
      const m = await import("/dist/code/index.js");
      window.__codeStop = window.__editor.use(m.codeBlocks({ highlight: m.tokenize, copy: true }));
    });
    const marks = () => page.evaluate(() => {
      const out = {};
      if (!globalThis.CSS?.highlights) return null;
      for (const [key, h] of CSS.highlights) out[key] = [...h].map((r) => r.toString());
      return out;
    });

    // ---- code blocks
    await reset('<pre><code class="language-js">const a = 1;</code></pre><p>after</p>');
    const supported = await page.evaluate(() => !!globalThis.CSS?.highlights && typeof Highlight === "function");
    check(`${name} (code) the browser has custom highlights`, supported, "CSS.highlights");
    check(`${name} (code) a block with a language is highlighted by ranges, with nothing added to the page`,
      JSON.stringify((await marks())?.["rte-code-keyword"]) === '["const"]' && JSON.stringify((await marks())?.["rte-code-number"]) === '["1"]'
        && (await page.evaluate(() => document.querySelector("#ed pre").querySelectorAll("span").length)) === 0, await marks());
    await page.click("#ed pre");
    await page.keyboard.press("End");
    await page.keyboard.type(" // note");
    await page.keyboard.type("!");
    check(`${name} (code) typing in a highlighted block keeps the caret where it is, and the new text is highlighted`,
      (await html()) === '<pre><code class="language-js">const a = 1; // note!</code></pre><p>after</p>' && JSON.stringify((await marks())?.["rte-code-comment"]) === '["// note!"]', [await html(), await marks()]);
    await page.keyboard.press("Home");
    await page.keyboard.press("Tab");
    check(`${name} (code) Tab indents the line`, (await html()).startsWith('<pre><code class="language-js">  const a'), await html());
    await page.keyboard.press("Shift+Tab");
    check(`${name} (code) Shift+Tab outdents it`, (await html()).startsWith('<pre><code class="language-js">const a'), await html());
    await page.keyboard.press("Tab");
    await page.keyboard.press("ControlOrMeta+z");
    check(`${name} (code) undo takes an indent back`, (await html()).startsWith('<pre><code class="language-js">const a'), await html());
    // Something to move to: with nothing else on the page, a headless Firefox gives the focus straight back to the editor.
    await page.evaluate(() => { const b = document.createElement("button"); b.id = "after-ed"; b.textContent = "after"; document.getElementById("ed").after(b); });
    await page.keyboard.press("Escape");
    await page.keyboard.press("Tab");
    check(`${name} (code) Escape and then Tab moves the focus out of the editor`, await page.evaluate(() => document.activeElement?.id === "after-ed"), [await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80)), await html()]);
    await page.focus("#ed");
    await page.click("#ed pre");
    await page.keyboard.press("ControlOrMeta+a");
    await page.evaluate(() => document.addEventListener("copy", (e) => { window.__copied = e.clipboardData.getData("text/html"); }, { once: true }));
    await page.keyboard.press("ControlOrMeta+c");
    const copied = await page.evaluate(() => window.__copied ?? "");
    check(`${name} (code) copied HTML has the language and no highlight`, copied.includes('<code class="language-js">') && !copied.includes("rte-code"), copied);
    await page.evaluate(() => window.__editor.engine.commands.run("code.language", "python"));
    check(`${name} (code) the language command changes the class written out`, (await html()).startsWith('<pre><code class="language-python">'), await html());
    await page.evaluate(() => window.__editor.engine.commands.run("code.language", ""));
    check(`${name} (code) and clearing it writes a plain pre and takes the highlight away`, (await html()).startsWith("<pre>const a") && Object.keys((await marks()) ?? {}).filter((k) => k.startsWith("rte-code-")).length === 0, [await html(), await marks()]);
    await page.evaluate(() => window.__codeStop());
    check(`${name} (code) the page raised no errors`, errors.length === 0, errors);
    await browser.close();

    // ---- the picker in the styled toolbar
    const ui = await open(type, {}, "", "ui");
    await ui.page.evaluate(async () => {
      const m = await import("/dist/code/index.js");
      window.__one.editor.use(m.codeBlocks());
      window.__one.editor.setHtml("<pre>let x</pre><p>text</p>");
      window.__one.editor.focus();
    });
    await ui.page.waitForTimeout(50);
    const select = "#root [data-rte-item=code-language]";
    check(`${name} (code) the styled toolbar shows the language picker`, (await ui.page.locator(select).count()) === 1, "picker");
    await ui.page.click("#root pre");
    await ui.page.waitForTimeout(50);
    check(`${name} (code) the picker is usable in a code block and has a name`, await ui.page.evaluate((s) => { const el = document.querySelector(s); return !el.disabled && el.getAttribute("aria-disabled") !== "true" && !!(el.getAttribute("aria-label") || el.labels?.length); }, select), "enabled");
    await ui.page.selectOption(select, "python");
    await ui.page.waitForTimeout(50);
    check(`${name} (code) choosing a language in the picker sets it`, (await ui.page.evaluate(() => window.__one.editor.getHtml())).startsWith('<pre><code class="language-python">let x</code></pre>'), await ui.page.evaluate(() => window.__one.editor.getHtml()));
    await ui.page.click("#root p:last-of-type");
    await ui.page.waitForTimeout(50);
    check(`${name} (code) outside a code block the picker is disabled`, await ui.page.evaluate((s) => { const el = document.querySelector(s); return el.disabled || el.getAttribute("aria-disabled") === "true"; }, select), "disabled");
    check(`${name} (code) the styled page raised no errors`, ui.errors.length === 0, ui.errors);
    await ui.browser.close();

    // ---- collapsible sections
    const d = await open(type);
    await d.page.evaluate(async () => {
      const m = await import("/dist/details/index.js");
      window.__detailsStop = window.__editor.use(m.details());
    });
    const SECTION = "<details><summary>Summary text</summary><p>Body</p></details><p>after</p>";
    const isOpen = () => d.page.evaluate(() => document.querySelector("#ed details").open);
    await d.reset(SECTION);
    check(`${name} (details) a closed section is drawn closed with its summary`, (await isOpen()) === false && (await d.page.evaluate(() => document.querySelector("#ed details > summary")?.textContent)) === "Summary text", await d.html());
    // A click on the summary's text puts the caret there and leaves the section as it is.
    const summaryBox = await d.page.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector("#ed summary")); const b = r.getClientRects()[0]; const s = document.querySelector("#ed summary").getBoundingClientRect(); return { textLeft: b.left, textRight: b.right, top: s.top, height: s.height, left: s.left }; });
    await d.page.mouse.click(summaryBox.textLeft + 20, summaryBox.top + summaryBox.height / 2);
    await d.page.waitForTimeout(50);
    check(`${name} (details) a click on the summary's text does not open or close the section`, (await isOpen()) === false && (await d.html()) === SECTION, await d.html());
    await d.page.keyboard.type("X ");
    check(`${name} (details) typing and Space in the summary write text and do not toggle`, (await isOpen()) === false && /<summary>[^<]*X [^<]*<\/summary>/.test(await d.html()), await d.html());
    await d.reset(SECTION);
    await d.page.mouse.click(summaryBox.left + 4, summaryBox.top + summaryBox.height / 2);
    await d.page.waitForTimeout(50);
    check(`${name} (details) a click on the marker opens the section, in the document too`, (await isOpen()) === true && (await d.html()).startsWith("<details open>"), await d.html());
    await d.page.keyboard.press("ControlOrMeta+z");
    await d.page.waitForTimeout(50);
    check(`${name} (details) and undo closes it again`, (await isOpen()) === false && (await d.html()) === SECTION, await d.html());
    // Enter at the end of a closed summary opens it and starts its content.
    await d.reset(SECTION);
    await d.page.mouse.click(summaryBox.textLeft + 20, summaryBox.top + summaryBox.height / 2);
    await d.page.keyboard.press("End");
    await d.page.keyboard.press("Enter");
    await d.page.keyboard.type("new");
    check(`${name} (details) Enter at the end of a closed summary opens it and types into its content`, (await d.html()) === "<details open><summary>Summary text</summary><p>new</p><p>Body</p></details><p>after</p>" && (await isOpen()) === true, await d.html());
    await d.page.keyboard.press("Alt+Enter");
    await d.page.waitForTimeout(50);
    check(`${name} (details) Alt+Enter closes it and the caret goes to the summary`, (await isOpen()) === false && (await d.page.evaluate(() => getSelection().anchorNode?.parentElement?.closest("summary") !== null)), [await d.html(), await isOpen()]);
    // Arrow keys: down from a closed summary skips its content; up from the block below comes back to the summary.
    await d.page.keyboard.press("ArrowDown");
    await d.page.keyboard.type("D");
    check(`${name} (details) ArrowDown from a closed summary goes past its hidden content`, /<\/details><p>[^<]*D[^<]*<\/p>$/.test(await d.html()) && (await d.html()).includes("<p>new</p><p>Body</p>"), await d.html());
    await d.page.keyboard.press("ArrowUp");
    await d.page.keyboard.type("U");
    check(`${name} (details) ArrowUp from below a closed section comes back to its summary`, /<summary>[^<]*U[^<]*<\/summary>/.test(await d.html()), await d.html());
    // Backspace at the start of the summary takes the section away.
    await d.reset(SECTION);
    await d.page.mouse.click(summaryBox.textLeft + 20, summaryBox.top + summaryBox.height / 2);
    await d.page.keyboard.press("Home");
    await d.page.keyboard.press("Backspace");
    check(`${name} (details) Backspace at the start of the summary takes the section away`, (await d.html()) === "<p>Summary text</p><p>Body</p><p>after</p>", await d.html());
    // The caret put in a closed section's content (here by the program, as find does) shows it without changing the document.
    await d.reset(SECTION);
    await d.page.evaluate(() => { const ed = window.__editor; ed.engine.setSelection({ anchor: { path: [0, 1], offset: 1 }, focus: { path: [0, 1], offset: 1 } }); });
    await d.page.waitForTimeout(50);
    check(`${name} (details) a caret put in a closed section's content shows it, and the document still says closed`, (await isOpen()) === true && (await d.html()) === SECTION, [await isOpen(), await d.html()]);
    await d.page.evaluate(() => window.__editor.engine.setSelection({ anchor: { path: [1], offset: 0 }, focus: { path: [1], offset: 0 } }));
    await d.page.waitForTimeout(50);
    check(`${name} (details) and it closes again when the caret leaves`, (await isOpen()) === false && (await d.html()) === SECTION, [await isOpen(), await d.html()]);
    // Paste: a section pasted as HTML arrives as a section, and handlers on it do not.
    await d.reset("<p>x</p>");
    await d.page.evaluate(() => window.__editor.paste({ html: '<details open ontoggle="window.__bad=1"><summary onclick="window.__bad=1">P</summary><p>Q</p></details>' }));
    await d.page.waitForTimeout(50);
    check(`${name} (details) a pasted section is kept as a section, without its handlers`, (await d.html()).includes("<details open><summary>P</summary><p>Q</p></details>") && (await d.page.evaluate(() => window.__bad)) === undefined, await d.html());
    // Copying a word from a section's content and pasting it in a paragraph pastes the word, not a section.
    await d.reset("<details open><summary>Sum</summary><p>body text</p></details><p>x</p>");
    await d.page.evaluate(() => { const t = document.querySelector("#ed details > p").firstChild; window.__editor.selectDom(t, 0, t, 4); });
    await d.page.evaluate(() => document.addEventListener("copy", (e) => { window.__copied = e.clipboardData.getData("text/html"); }, { once: true }));
    await d.page.keyboard.press("ControlOrMeta+c");
    const word = await d.page.evaluate(() => window.__copied ?? "");
    check(`${name} (details) a word copied from a section's content is copied as a word`, word.includes("body") && !word.includes("<details"), word);
    // A press on the summary while the caret is somewhere else: on its text, beside it, twice for a word, and dragged.
    await d.reset("<details open><summary>Summary text</summary><p>Body</p></details><p>after</p>");
    const line = await d.page.evaluate(() => { const s = document.querySelector("#ed summary"); const r = document.createRange(); r.selectNodeContents(s); const b = r.getClientRects()[0]; return { left: b.left, right: b.right, y: b.top + b.height / 2, end: s.getBoundingClientRect().right }; });
    const caret = () => d.page.evaluate(() => { const s = window.__editor.engine.selection; return { path: s.focus.path.join("."), at: s.focus.offset, from: s.anchor.offset, text: getSelection().toString(), focused: document.activeElement === document.querySelector("#ed") }; });
    const elsewhere = async () => { await d.page.click("#ed > p"); await d.page.waitForTimeout(50); };
    await elsewhere();
    await d.page.mouse.click((line.left + line.right) / 2, line.y);
    await d.page.waitForTimeout(50);
    let now = await caret();
    check(`${name} (details) a click on the summary's text moves the caret there from another block`, now.path === "0.0" && now.at > 2 && now.at < 10 && now.focused, now);
    await elsewhere();
    await d.page.mouse.click(line.end - 20, line.y);
    await d.page.waitForTimeout(50);
    now = await caret();
    check(`${name} (details) a click beside the summary's text puts the caret at its end`, now.path === "0.0" && now.at === 12 && now.focused, now);
    await d.page.keyboard.type("!");
    check(`${name} (details) and typing goes on there`, (await d.html()).startsWith("<details open><summary>Summary text!</summary>"), await d.html());
    await d.page.keyboard.press("Backspace");
    await elsewhere();
    await d.page.mouse.dblclick(line.left + 12, line.y);
    await d.page.waitForTimeout(50);
    now = await caret();
    check(`${name} (details) a double click selects the word`, now.text.trim() === "Summary" && now.path === "0.0" && now.focused, now);
    await elsewhere();
    await d.page.mouse.move(line.left + 1, line.y);
    await d.page.mouse.down();
    await d.page.mouse.move(line.right - 2, line.y, { steps: 5 });
    await d.page.mouse.up();
    await d.page.waitForTimeout(50);
    now = await caret();
    check(`${name} (details) a drag over the summary selects its text`, now.text.length > 8 && now.path === "0.0" && now.at > 8 && now.from < 3 && now.focused, now);
    check(`${name} (details) and none of it opened or closed the section`, (await d.html()) === "<details open><summary>Summary text</summary><p>Body</p></details><p>after</p>" && (await isOpen()) === true, await d.html());

    // What the browser exposes for a summary, for the record (a screen reader itself is not checked).
    await d.reset("<details><summary>Named</summary><p>b</p></details><details><summary></summary><p>c</p></details>");
    const aria = await d.page.locator("#ed").ariaSnapshot().catch((e) => `unavailable: ${String(e).slice(0, 80)}`);
    console.log(`note: ${name} accessibility tree of two sections, one with an empty summary: ${JSON.stringify(aria)}`);
    check(`${name} (details) a section is a group named by its summary's text`, /group: Named/.test(aria), aria);
    // Read-only: the browser opens and closes sections on its own, and the document does not change.
    await d.reset(SECTION);
    await d.page.evaluate(() => window.__editor.setReadOnly(true));
    await d.page.click("#ed summary");
    await d.page.waitForTimeout(80);
    check(`${name} (details) in a read-only editor a click on the summary opens the section on the page only`, (await isOpen()) === true && (await d.html()) === SECTION, [await isOpen(), await d.html()]);
    await d.page.evaluate(() => window.__editor.setReadOnly(false));
    check(`${name} (details) the page raised no errors`, d.errors.length === 0, d.errors);
    // Without the plugin a section is still drawn and kept. None of the three engines opens a summary inside an editable area on a click.
    await d.page.evaluate(() => window.__detailsStop());
    await d.reset(SECTION);
    await d.page.click("#ed summary");
    await d.page.waitForTimeout(80);
    check(`${name} (details) without the plugin a click on the summary leaves the section and the document as they were`, (await isOpen()) === false && (await d.html()) === SECTION, [await isOpen(), await d.html()]);
    await d.browser.close();
  }
}
