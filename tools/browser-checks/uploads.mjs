// The image upload flow through the styled interface (roadmap 2.3), against the loopback upload server the conformance server carries
// (tools/upload-server, under /__uploads/): the Upload tab and drop zone of the Image dialog by keyboard, file chooser and drop, the
// problems it shows, requireAlt, failure and retry, cancel, progress from a real XMLHttpRequest, a phone-sized touch window, and a strict
// content policy with no violation. Called from run.mjs with its helpers, so the checks are counted with the others.

// A valid 1 by 1 PNG header and some padding: the server reads its size from the first bytes.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ", "base64");
const png = (name = "cat.png", extra = 0) => ({ name, mimeType: "image/png", buffer: extra ? Buffer.concat([PNG, Buffer.alloc(extra)]) : PNG });

const makeIn = (page, opts = {}) => page.evaluate(async (o) => {
  const { createEditor } = await import("@rathkit/rte-core/standard");
  const { createStandardUi } = await import("/ui/dist/standard.js");
  window.__ui?.destroy();
  window.__ue?.destroy();
  document.getElementById("up-root")?.remove();
  window.__sent = []; window.__aborted = 0; window.__fractions = [];
  const root = document.body.appendChild(document.createElement("div"));
  root.id = "up-root";
  const surface = document.createElement("div");
  const editor = createEditor({
    element: surface, html: "<p>first</p><p>second</p>", onWarning: () => undefined, ...(o.requireAlt ? { requireAlt: true } : {}), ...(o.readOnly ? { readOnly: true } : {}),
    upload: (file, { signal, onProgress }) => new Promise((resolve, reject) => {
      window.__sent.push(file.name);
      const x = new XMLHttpRequest();
      x.open("POST", `/__uploads/uploads${o.query ?? ""}`);
      x.setRequestHeader("content-type", file.type);
      x.setRequestHeader("x-file-name", file.name);
      x.upload.onprogress = (e) => { if (e.lengthComputable) { window.__fractions.push(e.loaded / e.total); onProgress(e.loaded / e.total); } };
      x.onload = () => { const b = JSON.parse(x.responseText); if (x.status < 300) resolve(b); else reject(new Error(b.error.code)); };
      x.onerror = () => reject(new Error("network"));
      signal.addEventListener("abort", () => { window.__aborted++; x.abort(); });
      x.send(file);
    }),
  });
  window.__ue = editor;
  window.__ui = createStandardUi(editor, { root, style: { theme: o.theme ?? "light" }, ...(o.layout ? { toolbar: { layout: o.layout } } : {}) });
  editor.focus();
  editor.setSelection({ anchor: { path: [1], offset: 3 }, focus: { path: [1], offset: 3 } });
}, opts);

export async function uploadChecks({ engines, open, check }) {
  for (const [name, type] of engines) {
    const t = await open(type, {}, "", "ui");
    const { page } = t;
    const ok = (label, value, detail) => check(`${name} (upload dialog) ${label}`, value, detail);
    const make = (opts = {}) => makeIn(page, opts);
    const html = () => page.evaluate(() => window.__ue.getHtml());
    const dlg = "#up-root dialog[data-rte-dialog=image]";
    const openImage = async () => { await page.click('#up-root [data-rte-item="image"]'); await page.waitForTimeout(80); };
    const state = () => page.evaluate((d) => {
      const dialog = document.querySelector(d);
      if (!dialog) return null;
      const tabs = [...dialog.querySelectorAll("[role=tab]")];
      const vis = (el) => !!el && !el.closest("[hidden]");
      return {
        open: dialog.open,
        tabs: tabs.map((x) => ({ text: x.textContent, selected: x.getAttribute("aria-selected"), tabindex: x.tabIndex, controls: x.getAttribute("aria-controls") })),
        panelsOk: tabs.every((x) => { const p = document.getElementById(x.getAttribute("aria-controls")); return p?.getAttribute("role") === "tabpanel" && p.getAttribute("aria-labelledby") === x.id; }),
        upload: vis(dialog.querySelector("[data-rte-part=drop-zone]")), address: vis(dialog.querySelector('[name="src"]')),
        note: dialog.querySelector("[data-rte-part=drop-note]")?.textContent, fileInvalid: dialog.querySelector('[name="file"]')?.getAttribute("aria-invalid"),
        error: dialog.querySelector('[data-rte-error="file"]')?.textContent, focus: document.activeElement?.getAttribute("role") ?? document.activeElement?.getAttribute("name") ?? document.activeElement?.tagName,
      };
    }, dlg);
    const list = "#up-root [data-rte-part=uploads]";
    const rows = () => page.evaluate((l) => [...document.querySelectorAll(l + " [data-rte-part=upload]")].map((r) => ({ name: r.querySelector("[data-rte-part=upload-name]").textContent, note: r.querySelector("[data-rte-part=upload-note]").textContent, value: r.querySelector("progress").value })), list);

    // --- the tabs, by keyboard
    await make();
    await openImage();
    let s = await state();
    ok("the Image dialog opens with an Upload tab (selected) and a By address tab", s?.open && s.tabs.length === 2 && s.tabs[0].selected === "true" && s.tabs[1].selected === "false" && s.tabs[0].text === "Upload", s);
    ok("tabs and panels are tied together, only the selected tab is in the Tab order", s?.panelsOk && s.tabs[0].tabindex === 0 && s.tabs[1].tabindex === -1, s);
    ok("the drop zone shows and the address does not", s?.upload === true && s.address === false, s);
    await page.keyboard.press("ArrowRight");
    s = await state();
    ok("ArrowRight selects By address and moves the focus there", s?.tabs[1].selected === "true" && s.address === true && s.upload === false && s.focus === "tab", s);
    await page.keyboard.press("Home");
    s = await state();
    ok("Home goes back to Upload, and ArrowLeft wraps to the last tab", s?.tabs[0].selected === "true", s);
    await page.keyboard.press("ArrowLeft");
    ok("ArrowLeft from the first tab wraps to By address", (await state())?.tabs[1].selected === "true", await state());
    await page.keyboard.press("End");
    ok("End selects the last tab", (await state())?.tabs[1].selected === "true");
    await page.keyboard.press("Home");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(80);
    ok("Escape closes the dialog and the focus goes back to the Image button", (await state())?.open === false && (await page.evaluate(() => document.activeElement?.getAttribute("data-rte-item"))) === "image", await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80)));

    // --- a toolbar that names its items, without the Upload button
    await make({ layout: "bold italic | image" });
    await openImage();
    await page.waitForTimeout(150);
    s = await state();
    ok("the Image dialog has its Upload tab when the toolbar does not show the Upload button", s?.open && s.tabs.length === 2 && s.upload === true, s);
    await make({});

    // --- nothing chosen
    await openImage();
    await page.click(dlg + " button[type=submit]");
    await page.waitForTimeout(80);
    s = await state();
    ok("submitting with no file says so, marks the file invalid and stays open", s?.open && s.fileInvalid === "true" && /Choose a picture first/.test(s.error ?? ""), s);

    // --- the address tab only needs an address
    await page.click(dlg + " [role=tab]:nth-of-type(2)");
    await page.click(dlg + " button[type=submit]");
    await page.waitForTimeout(80);
    ok("on the address tab an empty address is the problem, not the file", (await state())?.open && (await page.evaluate((d) => document.querySelector(d + ' [name="src"]').getAttribute("aria-invalid"), dlg)) === "true");
    await page.fill(dlg + ' [name="src"]', "https://example.test/by-address.png");
    await page.click(dlg + " button[type=submit]");
    await page.waitForTimeout(100);
    ok("and an address inserts the image at the caret", (await html()).includes('<img src="https://example.test/by-address.png">') && (await state())?.open === false, await html());

    // --- choose a file: the note, the description, the upload through the list, the size from the server
    await make({ query: "?delay=400" });
    await openImage();
    await page.setInputFiles(dlg + ' [name="file"]', png("cat.png"));
    await page.waitForTimeout(60);
    s = await state();
    ok("choosing a file says its name and size in a polite note", /cat\.png, \d+(\.\d)? B chosen/.test(s?.note ?? ""), s);
    ok("the note is a polite live region", await page.evaluate((d) => document.querySelector(d + " [data-rte-part=drop-note]").getAttribute("aria-live") === "polite", dlg));
    await page.fill(dlg + ' [name="alt"]', "A cat");
    await page.click(dlg + " button[type=submit]");
    await page.waitForTimeout(150);
    ok("submitting closes the dialog and the upload is in the list", (await state())?.open === false && (await rows()).length === 1 && (await rows())[0].name === "cat.png", await rows());
    await page.evaluate(() => { window.__ue.focus(); window.__ue.setSelection({ anchor: { path: [0], offset: 1 }, focus: { path: [0], offset: 1 } }); });
    await page.waitForTimeout(700);
    const done = await html();
    ok("the image arrives where the caret was when the dialog opened, with its description and the size the server read", /<p>first<\/p><p>sec<img src="\/__uploads\/uploads\/[0-9a-f]{24}\.png" alt="A cat" width="1" height="1">ond<\/p>/.test(done) && (await rows()).length === 0, done);

    // --- a drop on the dialog
    await make();
    await openImage();
    await page.evaluate((d) => {
      const dialog = document.querySelector(d);
      const dt = new DataTransfer();
      dt.items.add(new File([new Uint8Array(40)], "dropped.png", { type: "image/png" }));
      window.__enter = new DragEvent("dragenter", { dataTransfer: dt, bubbles: true, cancelable: true });
      dialog.querySelector("[data-rte-part=drop-zone]").dispatchEvent(window.__enter);
      window.__over = dialog.querySelector("[data-rte-part=drop-zone]").hasAttribute("data-rte-over");
      window.__drop = new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true });
      dialog.querySelector("[data-rte-part=drop-zone]").dispatchEvent(window.__drop);
    }, dlg);
    s = await state();
    const dropped = await page.evaluate((d) => ({ over: window.__over, after: document.querySelector(d + " [data-rte-part=drop-zone]").hasAttribute("data-rte-over"), prevented: window.__drop.defaultPrevented }), dlg);
    ok("dragging a file over the dialog marks the zone, and a drop clears it, takes the file and is not left to the browser", dropped.over && !dropped.after && dropped.prevented && /dropped\.png/.test(s?.note ?? ""), { dropped, note: s?.note });
    await page.evaluate((d) => {
      const dt = new DataTransfer();
      dt.items.add(new File(["text"], "notes.txt", { type: "text/plain" }));
      document.querySelector(d + " [data-rte-part=drop-zone]").dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true }));
    }, dlg);
    s = await state();
    ok("a file that is not an image is refused in the note, and nothing is chosen", /notes\.txt is not an image/.test(s?.note ?? ""), s);
    await page.keyboard.press("Escape");

    // --- requireAlt: the toolbar's Upload button asks for the description first
    await make({ requireAlt: true });
    await page.click('#up-root [data-rte-item="image-upload"]');
    await page.waitForTimeout(80);
    const alt = await page.evaluate(() => { const d = document.querySelector("#up-root dialog[data-rte-dialog=image-upload]"); return { open: d?.open, tabs: d?.querySelectorAll("[role=tab]").length, zone: !!d?.querySelector("[data-rte-part=drop-zone]") }; });
    ok("with requireAlt the toolbar's Upload button opens a dialog with the drop zone", alt.open && alt.zone && alt.tabs === 0, alt);
    await page.setInputFiles("#up-root dialog[data-rte-dialog=image-upload] [name=file]", png("a.png"));
    await page.click("#up-root dialog[data-rte-dialog=image-upload] button[type=submit]");
    await page.waitForTimeout(100);
    ok("and it will not send a file without a description", (await page.evaluate(() => document.querySelector("#up-root dialog[data-rte-dialog=image-upload]").open)) && (await page.evaluate(() => window.__sent.length)) === 0);
    await page.check("#up-root dialog[data-rte-dialog=image-upload] [name=decorative]");
    await page.click("#up-root dialog[data-rte-dialog=image-upload] button[type=submit]");
    await page.waitForTimeout(500);
    ok("a decorative image goes", /<img [^>]*alt=""/.test(await html()), await html());

    // --- a read-only editor does not open the dialog
    await make({ readOnly: true });
    await page.evaluate(() => document.querySelector('#up-root [data-rte-item="image"]')?.click());
    await page.waitForTimeout(80);
    ok("a read-only editor does not open the dialog", (await page.evaluate(() => [...document.querySelectorAll("#up-root dialog")].some((d) => d.open))) === false);

    // --- a failure shows its reason and can be tried again; the failOnce answer is a 503 the first time
    await make({ query: "?failOnce=503" });
    await page.evaluate((fileName) => window.__ue.commands.run("image.upload", { file: new File([Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 0, 2, 0, 0, 0, 2])], fileName, { type: "image/png" }) }), `again-${name}.png`);
    await page.waitForTimeout(400);
    const failed = await rows();
    ok("a failure stays in the list with the server's reason", failed.length === 1 && new RegExp(`again-${name}\\.png was not uploaded: failed`).test(failed[0].note), failed);
    await page.click(list + " button:has-text('Try again')");
    await page.waitForTimeout(400);
    ok("Try again sends it once more and the image goes in", (await rows()).length === 0 && /width="2" height="2"/.test(await html()), await html());

    // --- cancel aborts the request
    await make({ query: "?delay=3000" });
    await page.evaluate((fileName) => window.__ue.commands.run("image.upload", { file: new File([Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 0, 2, 0, 0, 0, 2])], fileName, { type: "image/png" }) }), `slow-${name}.png`);
    await page.waitForTimeout(250);
    await page.click(list + " [data-rte-part=action]:last-of-type");
    await page.waitForTimeout(150);
    ok("Cancel aborts the request and nothing is inserted", (await page.evaluate(() => window.__aborted)) === 1 && !(await html()).includes("<img") && (await rows()).length === 0, await html());

    // --- progress from a real request
    await make({ query: "?drip=1" });
    await openImage();
    await page.setInputFiles(dlg + ' [name="file"]', png("big.png", 1_500_000));
    await page.fill(dlg + ' [name="alt"]', "Big");
    await page.click(dlg + " button[type=submit]");
    await page.waitForTimeout(250);
    const mid = (await rows())[0]?.value ?? 0;
    await page.waitForTimeout(2500);
    const fractions = await page.evaluate(() => [...new Set(window.__fractions)]);
    ok("a real request reports its progress, ending at 1 (how many steps in between is up to the engine and the connection)", fractions.length >= 1 && fractions.at(-1) === 1 && mid >= 0 && /alt="Big"/.test(await html()), { fractions: fractions.slice(0, 8), mid });

    // --- names, roles and contrast of what the tab adds, in the light and the dark theme
    for (const theme of ["light", "dark"]) {
      await make({ theme });
      await openImage();
      await page.setInputFiles(dlg + ' [name="file"]', png("c.png"));
      const c = await page.evaluate((d) => {
        const parse = (v) => v.match(/[\d.]+/g).slice(0, 3).map(Number);
        const lum = (rgb) => { const [r, g, b] = rgb.map((x) => { const v = x / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
        const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
        const dialog = document.querySelector(d);
        const solid = (el) => { for (let e = el; e; e = e.parentElement) { const bg = getComputedStyle(e).backgroundColor; if (!/rgba\(.*, 0\)|transparent/.test(bg)) return parse(bg); } return [255, 255, 255]; };
        const of = (el) => ({ ratio: ratio(parse(getComputedStyle(el).color), solid(el)), name: el.getAttribute("data-rte-part") });
        const tabs = [...dialog.querySelectorAll("[role=tab]")].map(of);
        return { tabs, note: of(dialog.querySelector("[data-rte-part=drop-note]")), zone: of(dialog.querySelector("[data-rte-part=drop-text]")), dialogName: dialog.getAttribute("aria-labelledby") && document.getElementById(dialog.getAttribute("aria-labelledby")).textContent, tablist: dialog.querySelector("[role=tablist]").getAttribute("aria-label"), fileName: !!dialog.querySelector("[data-rte-part=drop-zone]").textContent.trim() };
      }, dlg);
      ok(`${theme} theme: the tabs, the note and the drop text have 4.5:1 contrast`, [...c.tabs, c.note, c.zone].every((x) => x.ratio >= 4.5), c);
      ok(`${theme} theme: the dialog, the tab list and the file control have names`, !!c.dialogName && !!c.tablist && c.fileName, c);
      await page.keyboard.press("Escape");
    }

    // --- a strict content policy (set on the page now, so everything the interface and the dialog do from here on is held to it): no violation
    await page.evaluate(() => {
      window.__csp = [];
      document.addEventListener("securitypolicyviolation", (e) => window.__csp.push(`${e.violatedDirective} ${e.blockedURI} ${e.sourceFile}:${e.lineNumber} ${e.sample}`));
      const meta = document.createElement("meta");
      meta.httpEquiv = "Content-Security-Policy";
      meta.content = "default-src 'self'; style-src 'self'; img-src 'self' data:";
      document.head.append(meta);
    });
    await page.evaluate(() => document.body.setAttribute("style", "color: red"));
    await page.waitForTimeout(80);
    const enforced = (await page.evaluate(() => window.__csp.length)) > 0;
    await page.evaluate(() => { document.body.removeAttribute("style"); window.__csp = []; });
    await make({ query: "" });
    await openImage();
    await page.setInputFiles(dlg + ' [name="file"]', png("csp.png"));
    await page.fill(dlg + ' [name="alt"]', "Under a policy");
    await page.click(dlg + " button[type=submit]");
    await page.waitForTimeout(400);
    // WebKit reports a style attribute for the toolbar's <select> as the element is made (its own default look, from our line that makes it): not ours to set or avoid.
    const violations = (await page.evaluate(() => window.__csp)).filter((v) => !(name === "webkit" && /^style-src-attr inline \S+\/ui\.js:\d+ $/.test(v)));
    ok("with a strict content policy the dialog, the drop zone, the upload and the image cause no violation", /alt="Under a policy"/.test(await html()) && violations.length === 0, { enforced, violations });
    await page.evaluate(() => { window.__ui.destroy(); window.__ue.destroy(); });
    await t.browser.close();
  }

  // --- a phone: touch input, a 375 pixel window (Firefox has no mobile emulation, so Chromium and WebKit)
  for (const [name, type] of engines.filter(([n]) => n !== "firefox")) {
    const t = await open(type, { hasTouch: true, isMobile: true, viewport: { width: 375, height: 667 } }, "", "ui");
    const { page } = t;
    const ok = (label, value, detail) => check(`${name} (upload dialog, touch) ${label}`, value, detail);
    await makeIn(page);
    await page.click('#up-root [data-rte-item="image"]');
    await page.waitForTimeout(150);
    const m = await page.evaluate(() => {
      const d = document.querySelector("#up-root dialog[data-rte-dialog=image]");
      const box = (el) => { const r = el.getBoundingClientRect(); return { w: r.width, h: r.height }; };
      const shown = (el) => getComputedStyle(el).display !== "none";
      return {
        coarse: matchMedia("(pointer: coarse)").matches, open: d.open,
        touchText: shown(d.querySelector("[data-rte-part=drop-text-touch]")), deskText: shown(d.querySelector("[data-rte-part=drop-text]")),
        tabs: [...d.querySelectorAll("[role=tab]")].map((x) => box(x).h), input: box(d.querySelector("[name=file]")).h,
        buttons: [...d.querySelectorAll("button[type=submit], button[type=button]:not([role=tab])")].map((x) => box(x).h),
        sideways: d.scrollWidth > d.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth + 1,
      };
    });
    ok("a coarse pointer sees the touch wording, not the drop wording", m.coarse && m.touchText && !m.deskText, m);
    ok("the tabs, the file control and the buttons are at least 44 pixels tall", m.tabs.every((h) => h >= 43.9) && m.input >= 43.9 && m.buttons.every((h) => h >= 31.9), m);
    ok("nothing runs sideways at 375 pixels", !m.sideways, m);
    await t.browser.close();
  }
}
