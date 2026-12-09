// The editing modes (roadmap 6.4) with real keys and a real paste, through the standard editor and the element. Called from
// run.mjs with its helpers, so the checks are counted with the others.

export async function modeChecks({ engines, open, check }) {
  for (const [name, type] of engines) {
    const { browser, page, errors } = await open(type);
    const ok = (label, value, detail) => check(`${name} (modes) ${label}`, value, detail);
    await page.evaluate(async () => {
      const { createEditor } = await import("/dist/standard/index.js");
      const { plainText } = await import("/dist/modes/index.js");
      const make = (id, mode, html) => {
        const element = document.body.appendChild(document.createElement("div"));
        element.id = id;
        return createEditor({ element, html, mode });
      };
      window.__modes = { inline: make("m-inline", "inline", "ab"), single: make("m-single", "single-line", "ab"), plain: make("m-plain", "plain", "ab"), plainText };
    });
    const html = (key) => page.evaluate((k) => window.__modes[k].getHtml(), key);
    const caretAt = (key, offset) => page.evaluate(([k, o]) => { const e = window.__modes[k]; e.focus(); e.setSelection({ anchor: { path: [0], offset: o }, focus: { path: [0], offset: o } }); }, [key, offset]);
    /** A paste carrying this data, as a browser sends it. */
    const paste = (key, data) => page.evaluate(([k, d]) => {
      const transfer = new DataTransfer();
      for (const [kind, value] of Object.entries(d)) transfer.setData(kind, value);
      const event = new ClipboardEvent("paste", { clipboardData: transfer, bubbles: true, cancelable: true });
      // Some engines leave the data out of a made event; it is put on by hand there.
      if (!event.clipboardData?.types.length) Object.defineProperty(event, "clipboardData", { value: transfer });
      window.__modes[k].element?.dispatchEvent(event) ?? document.getElementById(`m-${k}`).dispatchEvent(event);
    }, [key, data]);

    await caretAt("single", 1);
    await page.keyboard.press("Enter");
    await page.keyboard.press("Shift+Enter");
    await page.keyboard.type("x");
    ok("a single line takes no Enter", (await html("single")) === "axb", await html("single"));
    ok("and says it is one line", (await page.getAttribute("#m-single", "aria-multiline")) === "false");
    await paste("single", { "text/html": "<h1>one</h1><ul><li>two</li></ul>", "text/plain": "one\ntwo" });
    ok("what is pasted there goes on the same line", (await html("single")) === "axone twob", await html("single"));

    await caretAt("inline", 1);
    await page.keyboard.press("Enter");
    await page.keyboard.type("x");
    ok("Enter in inline text is a line break", (await html("inline")) === "a<br>xb", await html("inline"));
    await page.keyboard.press("Backspace");
    await page.keyboard.press("Backspace");
    ok("and Backspace takes it away", (await html("inline")) === "ab", await html("inline"));
    await caretAt("inline", 2);
    await page.keyboard.type(" # not a heading");
    ok("typed block shortcuts stay as typed", (await html("inline")) === "ab # not a heading", await html("inline"));

    await caretAt("plain", 2);
    await page.keyboard.press("ControlOrMeta+b");
    await page.keyboard.type("c");
    await paste("plain", { "text/html": "<p><strong>d</strong></p>", "text/plain": "d" });
    ok("plain text takes no formatting, typed or pasted", (await html("plain")) === "abcd", await html("plain"));
    await page.keyboard.press("Enter");
    await page.keyboard.type("e < f");
    ok("plain text has lines", (await page.evaluate(() => window.__modes.plainText(window.__modes.plain.doc))) === "abcd\ne < f", await html("plain"));
    ok("find still works there", await page.evaluate(() => { const c = window.__modes.plain.commands; c.run("find.open"); c.run("find.set", { query: "ab" }); return c.state("find.next").enabled; }));
    ok("and counts do", await page.evaluate(() => window.__modes.plain.counts().document.words === 3), await page.evaluate(() => window.__modes.plain.counts()));

    await page.goto(new URL("/element/demo/", page.url()).href);
    await page.waitForFunction("window.__elementReady===true");
    await page.evaluate(() => {
      const form = document.body.appendChild(document.createElement("form"));
      form.innerHTML = '<rte-editor id="title" name="title" label="Title" mode="single-line" value="Hello"></rte-editor>';
    });
    await page.click("#title [data-rte-surface]");
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await page.keyboard.type("!");
    ok("the element takes a mode attribute, and the form gets the line", await page.evaluate(() => {
      const el = document.querySelector("#title");
      return el.value === "Hello!" && new FormData(el.form).get("title") === "Hello!";
    }), await page.evaluate(() => document.querySelector("#title").value));

    ok("no page errors", errors.length === 0, errors);
    await browser.close();
  }
}
