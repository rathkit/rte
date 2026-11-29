// One suite for every dialog of the styled interface (roadmap 6.2, docs/UI.md "Dialogs"), then the link and anchor flows (2.2, 2.8).
// The dialogs are found by reading the editor's interface items, not listed by hand, and each needs a fixture here: a dialog added
// later with no fixture fails the suite, so it cannot skip these rules. Called from run.mjs with its helpers, so the checks are counted.

/** For a press on a control that is off, or one that may not be there. */
const PRESS_DISABLED = { force: true, timeout: 500 };

const TABLE = "<table><tbody><tr><td>a</td><td>b</td></tr><tr><td>c</td><td>d</td></tr></tbody></table>";

/**
 * What each dialog needs to be tried: a document, where the caret or selection goes (the first text in `select[0]`, from offset
 * `select[1]` to `select[2]`; or `image` to pick the first image), values that work and what they change, and, where the dialog has
 * one, values it refuses.
 */
const FIXTURES = {
  link: { html: "<p>one two three</p>", select: ["p", 4, 7], fill: { href: "https://x.test" }, changed: (h) => h.includes('<a href="https://x.test">two</a>'), invalid: { href: "javascript:alert(1)" }, required: "href" },
  anchor: { html: "<h2>Title</h2><p>body</p>", select: ["p", 1, 1], fill: { id: "here" }, changed: (h) => h.includes('<p id="here">body</p>'), invalid: { id: "1 bad" } },
  image: { html: "<p>one two</p>", select: ["p", 3, 3], fill: { src: "https://example.test/cat.png", alt: "A cat" }, changed: (h) => h.includes('alt="A cat"'), invalid: { src: "javascript:alert(1)" }, required: "src" },
  "image-properties": { html: '<p>a<img src="https://example.test/x.png" alt="dot" width="100">b</p>', image: true, fill: { alt: "a dot" }, changed: (h) => h.includes('alt="a dot"') },
  "list-start": { html: "<ol><li>one</li><li>two</li></ol>", select: ["li", 1, 1], fill: { start: "4" }, changed: (h) => h.includes('start="4"') },
  "table-column-width": { html: TABLE, select: ["td p", 0, 0], fill: { width: "30%" }, changed: (h) => h.includes("30%") },
  "table-properties": { html: TABLE, select: ["td p", 0, 0], fill: { caption: "Results", width: "80%" }, changed: (h) => h.includes("<caption>Results</caption>") },
  "cell-row-height": { html: TABLE, select: ["td p", 0, 0], fill: { height: "80" }, changed: (h) => h.includes("80px") },
};

/** Every dialog item the editor's interface draws, with the menu it sits in (if any). */
function dialogItems() {
  const ui = window.__one.editor.ui;
  const out = [];
  const visit = (item, menu) => {
    if (item.kind === "dialog") out.push({ id: item.id, menu, fields: item.fields.map((f) => f.name) });
    if (item.kind === "menu") for (const child of item.items) visit(child, item.id);
  };
  for (const item of ui.items("toolbar.main")) visit(item, undefined);
  return out;
}

export async function dialogSuite({ engines, open, check }) {
  for (const [name, type] of engines) {
    const t = await open(type, {}, "", "ui");
    const { page } = t;
    const html = () => page.evaluate(() => window.__one.editor.getHtml());
    const openDialog = () => page.evaluate(() => [...document.querySelectorAll("#root dialog[data-rte-part=dialog]")].find((d) => d.open)?.getAttribute("data-rte-dialog") ?? (document.querySelector("#root dialog[data-rte-shortcuts]")?.open ? "shortcuts" : null));
    const items = await page.evaluate(dialogItems);
    check(`${name} dialogs: the suite finds the dialogs of the standard interface`, items.length >= 7, items.map((i) => i.id));
    for (const item of items) {
      const fx = FIXTURES[item.id];
      check(`${name} dialogs: ${item.id} has a fixture in the dialog suite`, !!fx, item.id);
      if (!fx) continue;
      const label = `${name} dialogs (${item.id})`;
      const setUp = async () => {
        await page.evaluate(([fixture]) => {
          const e = window.__one.editor;
          e.setReadOnly(false);
          e.setHtml(fixture.html);
          e.focus();
          const content = document.querySelector("#root [data-rte-part=content]");
          if (fixture.image) {
            const img = content.querySelector("img");
            const i = [...img.parentNode.childNodes].indexOf(img);
            e.selectDom(img.parentNode, i, img.parentNode, i + 1);
          } else {
            const n = content.querySelector(fixture.select[0]).firstChild;
            e.selectDom(n, fixture.select[1], n, fixture.select[2]);
          }
        }, [{ html: fx.html, image: fx.image, select: fx.select }]);
        await page.waitForTimeout(60);
      };
      const opener = item.menu ? `#root [data-rte-item="${item.menu}"]` : `#root [data-rte-item="${item.id}"]`;
      const show = async () => {
        await page.click(opener);
        await page.waitForTimeout(80);
        if (item.menu) { await page.click(`#root [data-rte-menu-item="${item.id}"]`); await page.waitForTimeout(80); }
        await page.waitForTimeout(40);
      };
      /** The open dialog's state: name, focus, fields and their labels, where it sits. */
      const look = () => page.evaluate(() => {
        const d = [...document.querySelectorAll("#root dialog[data-rte-part=dialog]")].find((x) => x.open);
        if (!d) return null;
        const title = document.getElementById(d.getAttribute("aria-labelledby") ?? "");
        const fields = [...d.querySelectorAll("[data-rte-part=field]")].filter((f) => !f.closest("[hidden]"));
        const r = d.getBoundingClientRect();
        return {
          id: d.getAttribute("data-rte-dialog"), named: !!title && title.textContent.trim() !== "" && d.getAttribute("aria-modal") === "true",
          focusInside: d.contains(document.activeElement), focusOnFirst: document.activeElement === fields[0],
          labelled: fields.every((f) => f.labels && f.labels.length > 0 && f.labels[0].textContent.trim() !== ""),
          count: fields.length, box: { left: r.left, right: r.right, top: r.top, bottom: r.bottom }, overflowX: d.scrollWidth > d.clientWidth + 1,
          errors: [...d.querySelectorAll("[data-rte-error]")].map((e) => e.textContent).join("").trim(),
          invalidTied: fields.filter((f) => f.getAttribute("aria-invalid") === "true").every((f) => { const e = document.getElementById(f.getAttribute("aria-describedby") ?? ""); return !!e && e.textContent.trim() !== ""; }) && fields.some((f) => f.getAttribute("aria-invalid") === "true"),
        };
      });
      const fill = (values) => page.evaluate((v) => {
        const d = [...document.querySelectorAll("#root dialog[data-rte-part=dialog]")].find((x) => x.open);
        for (const [k, value] of Object.entries(v)) { const f = d.querySelector(`[name="${k}"]`); if (f.type === "checkbox") f.checked = value === true; else f.value = value; }
        d.querySelector("[data-rte-part=field]").focus();
      }, values);

      // Opening: named, modal, focus on the first field, every field labelled.
      await setUp();
      const before = await html();
      await show();
      const first = await look();
      check(`${label} opens, named by its title and modal`, first?.id === item.id && first.named, first);
      check(`${label} takes the focus to its first field`, !!first?.focusOnFirst, first);
      check(`${label} labels every field`, !!first?.labelled && first.count > 0, first);
      // Tab stays inside: the page behind is out of reach.
      let escaped = false;
      for (let i = 0; i < (first?.count ?? 0) + 4; i++) {
        await page.keyboard.press("Tab");
        const where = await page.evaluate(() => { const a = document.activeElement; const d = [...document.querySelectorAll("#root dialog")].find((x) => x.open); return !a || a === document.body || (!!d && d.contains(a)); });
        if (!where) escaped = true;
      }
      check(`${label} keeps Tab inside the dialog`, !escaped, "tab");
      // Escape: closed, nothing changed, focus back where the dialog came from.
      await page.keyboard.press("Escape");
      await page.waitForTimeout(80);
      const back = await page.evaluate(([sel, menu]) => document.activeElement === document.querySelector(sel) || (!!menu && document.activeElement?.closest?.("[data-rte-part=menu-host]") !== null), [opener, !!item.menu]);
      check(`${label} closes on Escape, changes nothing, and gives the focus back to what opened it`, (await openDialog()) === null && (await html()) === before && back, await html());
      // Problems: shown next to the field, tied to it, and the dialog stays open.
      if (fx.invalid || fx.required) {
        await setUp();
        await show();
        await fill(fx.invalid ?? { [fx.required]: "" });
        await page.keyboard.press("Enter");
        await page.waitForTimeout(80);
        const bad = await look();
        check(`${label} refuses a bad value: it stays open and says why, next to the field and tied to it`, bad?.id === item.id && bad.errors !== "" && bad.invalidTied && (await html()) === before, bad);
        await page.keyboard.press("Escape");
        await page.waitForTimeout(60);
      }
      // Enter submits from the last field (a checkbox or a list too), the command runs, and the focus goes back.
      await setUp();
      await show();
      await fill(fx.fill);
      await page.evaluate(() => { const d = [...document.querySelectorAll("#root dialog")].find((x) => x.open); const f = [...d.querySelectorAll("[data-rte-part=field]")].filter((x) => !x.closest("[hidden]") && x.tagName !== "TEXTAREA"); f[f.length - 1].focus(); });
      await page.keyboard.press("Enter");
      await page.waitForTimeout(120);
      const after = await html();
      check(`${label} submits on Enter from its last field, closes, and runs the command`, (await openDialog()) === null && fx.changed(after), after);
      // Read-only: a dialog that would change the document does not open.
      await setUp();
      await page.evaluate(() => window.__one.editor.setReadOnly(true));
      await page.waitForTimeout(40);
      // The control is disabled, so a plain click would wait for it to be enabled until it timed out: press it anyway, and briefly.
      await page.click(opener, PRESS_DISABLED).catch(() => undefined);
      await page.waitForTimeout(80);
      if (item.menu) { await page.click(`#root [data-rte-menu-item="${item.id}"]`, PRESS_DISABLED).catch(() => undefined); await page.waitForTimeout(80); }
      check(`${label} does not open in a read-only editor`, (await openDialog()) === null, await openDialog());
      await page.keyboard.press("Escape");
      await page.evaluate(() => window.__one.editor.setReadOnly(false));
      // A small window (320 by 256, as at 400% zoom): the dialog fits, and scrolls inside itself, never sideways.
      const size = page.viewportSize();
      await page.setViewportSize({ width: 320, height: 256 });
      await setUp();
      await page.evaluate(([sel]) => document.querySelector(sel).scrollIntoView(), [opener]);
      await show();
      const small = await look();
      check(`${label} fits a 320 by 256 window and does not scroll sideways`, !!small && small.box.left >= 0 && small.box.right <= 320 && small.box.top >= 0 && small.box.bottom <= 256 && !small.overflowX, small);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(60);
      await page.setViewportSize(size);
    }
    // The keyboard shortcuts list is a dialog too: the same focus rules.
    await page.click('#root [data-rte-item="shortcuts"]');
    await page.waitForTimeout(80);
    check(`${name} dialogs (shortcuts) opens modal with the focus inside`, await page.evaluate(() => { const d = document.querySelector("#root dialog[data-rte-shortcuts]"); return d.open && d.getAttribute("aria-modal") === "true" && d.contains(document.activeElement); }));
    await page.keyboard.press("Escape");
    await page.waitForTimeout(60);
    check(`${name} dialogs (shortcuts) closes on Escape with the focus back on its button`, await page.evaluate(() => !document.querySelector("#root dialog[data-rte-shortcuts]").open && document.activeElement === document.querySelector('#root [data-rte-item="shortcuts"]')));
    check(`${name} dialogs: no page errors`, t.errors.length === 0, t.errors);
    await t.browser.close();
  }
}

/** The link and anchor flows of the styled interface, end to end. */
export async function linkSuite({ engines, open, check }) {
  for (const [name, type] of engines) {
    const t = await open(type, {}, "", "ui");
    const { page } = t;
    const html = () => page.evaluate(() => window.__one.editor.getHtml());
    const set = (h, sel) => page.evaluate(([value, s]) => { const e = window.__one.editor; e.setHtml(value); e.focus(); const n = document.querySelectorAll("#root [data-rte-part=content] " + s[0])[s[3] ?? 0].firstChild; e.selectDom(n, s[1], n, s[2]); }, [h, sel]);
    const dialog = () => page.evaluate(() => [...document.querySelectorAll("#root dialog[data-rte-part=dialog]")].find((x) => x.open)?.getAttribute("data-rte-dialog") ?? null);
    const field = (n) => `#root dialog[open] [name="${n}"]`;
    const label = `${name} links`;

    // A link at a caret, with its words.
    await set("<p>ab</p>", ["p", 1, 1]);
    await page.waitForTimeout(60);
    await page.click('#root [data-rte-item="link"]');
    await page.waitForTimeout(80);
    await page.fill(field("href"), "www.example.test");
    await page.fill(field("text"), "Example");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(100);
    check(`${label}: a link is put in at the caret with its words, and an address starting with www. gets https://`, (await html()) === '<p>a<a href="https://www.example.test">Example</a>b</p>', await html());
    // Editing it: words, title, link types, new tab; the dialog starts with what is there.
    await set('<p>go <a href="https://x.test">there</a></p>', ["a", 2, 2]);
    await page.waitForTimeout(60);
    await page.click('#root [data-rte-item="link"]');
    await page.waitForTimeout(80);
    check(`${label}: opened in a link, the dialog shows its address and words`, await page.evaluate(() => { const d = [...document.querySelectorAll("#root dialog")].find((x) => x.open); return d.querySelector("[name=href]").value === "https://x.test" && d.querySelector("[name=text]").value === "there"; }));
    await page.fill(field("text"), "here");
    await page.fill(field("title"), "The X site");
    await page.fill(field("rel"), "nofollow");
    await page.check(field("newTab"));
    await page.keyboard.press("Enter");
    await page.waitForTimeout(100);
    check(`${label}: the words, title, link types and new tab are set together`, (await html()) === '<p>go <a href="https://x.test" title="The X site" target="_blank" rel="noopener noreferrer nofollow">here</a></p>', await html());
    // An address the editor's policy refuses: the dialog says so and stays open.
    await set("<p>call me</p>", ["p", 0, 4]);
    await page.waitForTimeout(60);
    await page.click('#root [data-rte-item="link"]');
    await page.waitForTimeout(80);
    await page.fill(field("href"), "ftp://files.test/x");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(80);
    check(`${label}: a scheme the content policy does not allow is refused with a message tied to the field`, (await dialog()) === "link" && (await page.evaluate(() => { const f = document.querySelector("#root dialog[open] [name=href]"); const e = document.getElementById(f.getAttribute("aria-describedby")); return f.getAttribute("aria-invalid") === "true" && /not an address/.test(e.textContent); })) && (await html()) === "<p>call me</p>");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(60);
    // Linking to a heading: the list of places, which fills the address; the heading keeps the id from then on.
    await set("<h2>Getting started</h2><p>see below</p><h2>Notes</h2>", ["p", 4, 9]);
    await page.waitForTimeout(60);
    await page.click('#root [data-rte-item="link"]');
    await page.waitForTimeout(80);
    check(`${label}: the dialog lists the document's headings as places to link to`, await page.evaluate(() => { const s = document.querySelector("#root dialog[open] [name=anchor]"); return !s.closest("[hidden]") && [...s.options].map((o) => `${o.value}|${o.textContent}`).join() === "|Choose…,#getting-started|Getting started,#notes|Notes" && s.labels[0].textContent !== ""; }));
    await page.selectOption(field("anchor"), "#notes");
    await page.waitForTimeout(40);
    check(`${label}: choosing a place fills the address`, (await page.inputValue(field("href"))) === "#notes");
    await page.focus(field("anchor"));
    await page.keyboard.press("Enter");
    await page.waitForTimeout(100);
    check(`${label}: Enter on the list submits, and the link leads to the heading, which now keeps its id`, (await html()) === '<h2>Getting started</h2><p>see <a href="#notes">below</a></p><h2 id="notes">Notes</h2>', await html());
    await page.evaluate(() => window.__one.editor.setHtml("<p>nothing to link to</p>"));
    await page.waitForTimeout(40);
    await page.click('#root [data-rte-item="link"]', PRESS_DISABLED).catch(() => undefined);
    await page.waitForTimeout(80);
    check(`${label}: with no places in the document the list is not shown`, await page.evaluate(() => { const s = document.querySelector("#root dialog[open] [name=anchor]"); return !s || !!s.closest("[hidden]"); }));
    await page.keyboard.press("Escape");
    // Opening a link: Ctrl or Cmd+click, and the toolbar button. A place in the document moves the caret; anything else opens outside.
    await page.evaluate(() => { window.__opened = []; window.open = (u, target, features) => { window.__opened.push([u, target, features]); return null; }; });
    await set('<p>top <a href="#end">jump</a> <a href="https://x.test/">out</a></p><p>middle</p><h2 id="end">End</h2>', ["p", 1, 1]);
    await page.waitForTimeout(60);
    check(`${label}: the open-link button is off away from a link`, (await page.getAttribute('#root [data-rte-item="link-open"]', "aria-disabled")) === "true");
    await page.click("#root [data-rte-part=content] a[href='https://x.test/']", { modifiers: ["ControlOrMeta"] });
    await page.waitForTimeout(80);
    check(`${label}: Ctrl or Cmd+click on a link opens it in a new tab with no way back to the page`, await page.evaluate(() => JSON.stringify(window.__opened) === JSON.stringify([["https://x.test/", "_blank", "noopener,noreferrer"]])), await page.evaluate(() => window.__opened));
    await page.click("#root [data-rte-part=content] a[href='#end']", { modifiers: ["ControlOrMeta"] });
    await page.waitForTimeout(80);
    check(`${label}: and on a link to a place in the document, it moves the caret there`, await page.evaluate(() => JSON.stringify(window.__one.editor.selection.focus) === JSON.stringify({ path: [2], offset: 0 })), await page.evaluate(() => window.__one.editor.selection));
    await set('<p><a href="https://x.test/">out</a></p>', ["a", 1, 1]);
    await page.waitForTimeout(60);
    await page.click('#root [data-rte-item="link-open"]');
    await page.waitForTimeout(60);
    check(`${label}: the open-link button opens the link at the caret`, await page.evaluate(() => window.__opened.length === 2 && window.__opened[1][0] === "https://x.test/"));
    // Removing a link from a caret inside it.
    await set('<p>a <a href="https://x.test/">link</a> b</p>', ["a", 2, 2]);
    await page.waitForTimeout(60);
    await page.click('#root [data-rte-item="unlink"]');
    await page.waitForTimeout(60);
    check(`${label}: remove link from a caret inside takes the whole link away`, (await html()) === "<p>a link b</p>", await html());
    // An address pasted over selected text links it.
    await set("<p>read <strong>this</strong> now</p>", ["strong", 0, 4]);
    await page.waitForTimeout(60);
    await page.evaluate(() => window.__one.editor.paste({ text: "https://x.test/a" }));
    await page.waitForTimeout(60);
    check(`${label}: a pasted address over selected text makes it a link, keeping its formatting`, (await html()) === '<p>read <a href="https://x.test/a"><strong>this</strong></a> now</p>', await html());
    await set("<p>see it</p>", ["p", 4, 4]);
    await page.waitForTimeout(60);
    await page.evaluate(() => window.__one.editor.paste({ text: "https://x.test/b" }));
    await page.waitForTimeout(60);
    check(`${label}: an address pasted at a caret comes in as a link`, (await html()) === '<p>see <a href="https://x.test/b">https://x.test/b</a>it</p>', await html());
    // Anchors: name a paragraph, a taken name is refused, ids round trip.
    await set('<p id="taken">one</p><p>two</p>', ["p", 1, 1, 1]);
    await page.waitForTimeout(60);
    await page.click('#root [data-rte-item="anchor"]');
    await page.waitForTimeout(80);
    await page.fill(field("id"), "taken");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(80);
    check(`${name} anchors: a name already used is refused, with the reason next to the field`, (await dialog()) === "anchor" && (await page.evaluate(() => /already has this name/.test(document.getElementById(document.querySelector("#root dialog[open] [name=id]").getAttribute("aria-describedby")).textContent))));
    await page.fill(field("id"), "second");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(80);
    check(`${name} anchors: a new name is set on the paragraph`, (await html()) === '<p id="taken">one</p><p id="second">two</p>', await html());
    const source = '<h2 id="a">A</h2><p id="b">B <a href="#a" title="T" rel="nofollow">to a</a></p>';
    await page.evaluate((h) => window.__one.editor.setHtml(h), source);
    check(`${name} anchors: ids, titles and link types come back out as they went in`, (await html()) === source, await html());
    // Text an input method wrote is read back from the page: a link's title and link types must come back with it unchanged.
    await set('<p>x <a href="https://x.test" title="T" rel="nofollow">y</a> <a href="https://x.test">w</a> z</p>', ["p", 1, 1]);
    await page.waitForTimeout(60);
    await page.evaluate(() => {
      const el = window.__one.editor.element;
      el.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
      const text = el.querySelector("p").firstChild;
      text.data = "x日本 ";
      const range = document.createRange();
      range.setStart(text, 3);
      range.collapse(true);
      document.getSelection().removeAllRanges();
      document.getSelection().addRange(range);
      el.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "日本" }));
    });
    await page.waitForTimeout(120);
    check(`${name} anchors: after an input method writes in the paragraph, its links keep their title and link types`, (await html()) === '<p>x日本 <a href="https://x.test" title="T" rel="nofollow">y</a> <a href="https://x.test">w</a> z</p>', await html());
    check(`${name} anchors: ids are not put on the page inside the editor, where they could clash with the page's own`, await page.evaluate(() => !document.querySelector("#root [data-rte-part=content] [id='a'], #root [data-rte-part=content] [id='b']")));
    check(`${label}: no page errors, nothing fetched`, t.errors.length === 0 && t.outside.length === 0, [t.errors, t.outside]);
    await t.browser.close();
  }
}
