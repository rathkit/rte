// The textarea upgrade (roadmap 6.5) in a real form: the field keeps its name, value and validation, labels and reset work, and
// destroying puts the page back. Called from run.mjs with its helpers, so the checks are counted with the others.

const FORM = `<form id="f">
  <label for="body">Body</label>
  <textarea id="body" name="body" required rows="4" maxlength="40" placeholder="Say something">&lt;p&gt;Start&lt;/p&gt;</textarea>
  <label>Wrapped <textarea name="wrapped">&lt;p&gt;in&lt;/p&gt;</textarea></label>
  <fieldset id="set"><textarea name="boxed" aria-label="Boxed">&lt;p&gt;box&lt;/p&gt;</textarea></fieldset>
  <button type="submit">Send</button>
</form>
<div id="plain" class="mine"><p>Plain <strong>div</strong></p></div>`;

export async function upgradeChecks({ engines, open, check }) {
  for (const [name, type] of engines) {
    const { browser, page, errors } = await open(type);
    const ok = (label, value, detail) => check(`${name} (upgrade) ${label}`, value, detail);
    await page.evaluate(async (form) => {
      const { upgrade } = await import("/dist/upgrade/index.js");
      const host = document.body.appendChild(document.createElement("div"));
      host.innerHTML = form;
      const field = (n) => host.querySelector(`[name="${n}"]`);
      const sent = [];
      host.querySelector("#f").addEventListener("submit", (e) => { e.preventDefault(); sent.push(Object.fromEntries(new FormData(e.target))); });
      const plainBefore = host.querySelector("#plain").outerHTML;
      window.__up = {
        upgrade, host, field, sent, plainBefore, events: [],
        body: upgrade(field("body")), wrapped: upgrade(field("wrapped")), boxed: upgrade(field("boxed")), plain: upgrade(host.querySelector("#plain")),
      };
      for (const kind of ["input", "change"]) field("body").addEventListener(kind, () => window.__up.events.push(kind));
    }, FORM);
    const run = (fn, arg) => page.evaluate(fn, arg);
    const value = (n) => run((x) => window.__up.field(x).value, n);

    ok("the field is out of sight and a writing area is in its place", await run(() => {
      const { field, body } = window.__up;
      const t = field("body").getBoundingClientRect();
      return body.element.nextElementSibling === field("body") && t.width <= 1 && t.height <= 1 && body.element.getBoundingClientRect().height > 40;
    }));
    ok("an unedited field keeps its value exactly", (await value("body")) === "<p>Start</p>", await value("body"));
    ok("the writing area takes its name, placeholder and required from the field", await run(() => {
      const el = window.__up.body.element;
      return document.getElementById(el.getAttribute("aria-labelledby")).textContent === "Body"
        && el.getAttribute("aria-placeholder") === "Say something" && el.getAttribute("aria-required") === "true";
    }));
    ok("an aria-label is carried over", (await run(() => window.__up.boxed.element.getAttribute("aria-label"))) === "Boxed");

    await page.click('label[for="body"]');
    ok("clicking the label focuses the writing area", await run(() => document.activeElement === window.__up.body.element));
    await run(() => { const e = window.__up.body.editor; e.setSelection({ anchor: { path: [0], offset: 5 }, focus: { path: [0], offset: 5 } }); });
    await page.keyboard.type("ed");
    ok("typing keeps the field up to date", (await value("body")) === "<p>Started</p>", await value("body"));
    ok("and the field says input", await run(() => window.__up.events.includes("input")));
    await run(() => window.__up.wrapped.editor.focus());
    ok("leaving a changed field says change", await run(() => window.__up.events.includes("change")), await run(() => window.__up.events));

    await page.click("button[type=submit]");
    ok("submitting sends the document under the field's name", (await run(() => window.__up.sent.at(-1)?.body)) === "<p>Started</p>", await run(() => window.__up.sent));

    await run(() => { window.__up.body.editor.setHtml("<p>set by code</p>"); window.__up.host.querySelector("#f").requestSubmit(); });
    ok("a document set through the editor is the one submitted", (await run(() => window.__up.sent.at(-1)?.body)) === "<p>set by code</p>", await run(() => window.__up.sent.at(-1)));

    await run(() => { window.__up.field("body").value = "<p>from script</p>"; });
    ok("setting the field's value from a script updates the editor",
      (await run(() => window.__up.body.editor.getHtml())) === "<p>from script</p>" && (await value("body")) === "<p>from script</p>");

    await run(() => window.__up.host.querySelector("#f").reset());
    await page.waitForTimeout(50);
    ok("form reset goes back to the starting content",
      (await run(() => window.__up.body.editor.getHtml())) === "<p>Start</p>" && (await value("body")) === "<p>Start</p>", await value("body"));

    const before = await run(() => window.__up.sent.length);
    await run(() => { window.__up.field("body").value = ""; });
    ok("an empty document leaves the field empty", (await value("body")) === "" && !(await run(() => window.__up.field("body").checkValidity())));
    await run(() => window.__up.wrapped.editor.focus());
    await page.click("button[type=submit]");
    await page.waitForTimeout(100);
    ok("required stops the submit and brings you to the writing area",
      (await run(() => window.__up.sent.length)) === before && (await run(() => document.activeElement === window.__up.body.element
        && window.__up.body.element.getAttribute("aria-invalid") === "true")), await run(() => document.activeElement?.outerHTML.slice(0, 80)));
    await page.keyboard.type("x");
    ok("filling it in clears the invalid mark", !(await run(() => window.__up.body.element.hasAttribute("aria-invalid"))));

    await page.keyboard.type("y".repeat(60));
    ok("maxlength limits the text, not the HTML", (await run(() => window.__up.body.editor.getHtml())) === `<p>x${"y".repeat(39)}</p>`, await value("body"));

    await run(() => { window.__up.host.querySelector("#set").disabled = true; });
    await page.waitForTimeout(30);
    ok("a disabled fieldset disables the writing area", (await run(() => window.__up.boxed.element.getAttribute("aria-disabled"))) === "true");
    await run(() => { window.__up.host.querySelector("#set").disabled = false; window.__up.field("boxed").readOnly = true; });
    await page.waitForTimeout(30);
    ok("and readonly set later is followed", await run(() => !window.__up.boxed.element.hasAttribute("aria-disabled") && window.__up.boxed.element.getAttribute("aria-readonly") === "true"));

    await run(() => window.__up.wrapped.editor.setHtml(""));
    const box = await run(() => window.__up.wrapped.element.getBoundingClientRect().toJSON());
    await page.mouse.click(box.x + 10, box.y + box.height / 2);
    await page.keyboard.type("typed");
    ok("inside a wrapping label, clicking in the writing area keeps the focus there", (await value("wrapped")) === "<p>typed</p>", await value("wrapped"));

    ok("upgrading twice gives the same editor", await run(() => window.__up.upgrade(window.__up.field("body")) === window.__up.body));
    ok("a plain element is edited in place", await run(() => window.__up.plain.element.id === "plain" && window.__up.plain.element.getAttribute("contenteditable") === "true"));

    await run(() => { window.__up.body.editor.setHtml("<p>kept</p>"); window.__up.body.destroy(); });
    ok("destroy puts the textarea back with the current document", await run(() => {
      const t = window.__up.field("body");
      return t.value === "<p>kept</p>" && t.getAttribute("style") === null && !t.hasAttribute("aria-hidden") && !t.hasAttribute("tabindex")
        && !Object.hasOwn(t, "value") && t.previousElementSibling.tagName === "LABEL" && t.getBoundingClientRect().height > 40;
    }), await run(() => window.__up.field("body").outerHTML));
    await run(() => window.__up.wrapped.destroy({ revert: true }));
    ok("destroy with revert puts the starting value back", (await value("wrapped")) === "<p>in</p>", await value("wrapped"));
    await run(() => window.__up.plain.destroy({ revert: true }));
    ok("a plain element is left exactly as it was found", await run(() => window.__up.host.querySelector("#plain").outerHTML === window.__up.plainBefore),
      await run(() => window.__up.host.querySelector("#plain").outerHTML));

    ok("a form built before it is put on the page works once it is", await run(async () => {
      const form = document.createElement("form");
      form.innerHTML = '<textarea name="later">&lt;p&gt;a&lt;/p&gt;</textarea>';
      const handle = window.__up.upgrade(form.firstElementChild);
      document.body.append(form);
      handle.editor.setHtml("<p>b</p>");
      let sent;
      form.addEventListener("submit", (e) => { e.preventDefault(); sent = new FormData(form).get("later"); });
      form.requestSubmit();
      return sent === "<p>b</p>";
    }));
    ok("so does a field moved into its form after it was upgraded off the page", await run(async () => {
      const box = document.createElement("div");
      box.innerHTML = '<textarea name="moved">&lt;p&gt;a&lt;/p&gt;</textarea>';
      const handle = window.__up.upgrade(box.firstElementChild);
      const form = document.body.appendChild(document.createElement("form"));
      form.append(box);
      handle.editor.focus();
      handle.editor.setHtml("<p>c</p>");
      form.reset();
      await new Promise((done) => setTimeout(done, 30));
      return handle.editor.getHtml() === "<p>a</p>";
    }));
    ok("a textarea with nowhere to put the writing area is refused, and left alone", await run(() => {
      const field = document.createElement("textarea");
      try { window.__up.upgrade(field); return false; } catch { return !field.hasAttribute("style"); }
    }));

    ok("no page errors", errors.length === 0, errors);
    await browser.close();
  }
}
