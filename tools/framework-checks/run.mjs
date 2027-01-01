// Drives the wrappers, built against real React, Vue, Svelte, Angular and jQuery, in Chromium, Firefox and WebKit.
//   RTE_PLAYWRIGHT=<node_modules> RTE_PACK=<binary> tools/framework-checks/run.sh
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { provenance } from "../compat-matrix.mjs";
import { growth, probeScript, settle, snapshot } from "../leak/probe.mjs";

const base = process.argv[2];
const require = createRequire(`${process.env.RTE_PLAYWRIGHT}/`);
const { chromium, firefox, webkit } = require("playwright");
const engines = [["chromium", chromium], ["firefox", firefox], ["webkit", webkit]];
const apps = ["react", "vue", "svelte", "angular", "angular-aot", "jquery"];

let failures = 0;
let passes = 0;
const check = (name, ok, detail) => {
  if (ok) passes++;
  else {
    failures++;
    console.log(`FAIL ${name}\n  ${JSON.stringify(detail)}`);
  }
};

for (const [engine, type] of engines) {
  const browser = await type.launch();
  for (const app of apps) {
    const name = `${engine} ${app}`;
    const context = await browser.newContext();
    const outside = [];
    await context.route("**/*", (route) => {
      const url = route.request().url();
      if (/^(http:\/\/127\.0\.0\.1|data:|blob:|about:)/.test(url)) return route.continue();
      outside.push(url.slice(0, 80));
      return route.abort();
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e).slice(0, 160)));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 160)); });
    await page.goto(new URL(`/frameworks/dist/${app}.html`, base).href);
    await page.waitForFunction("window.__fw && window.__fw.ready === true");

    const surfaces = await page.locator("[contenteditable=true][aria-label=Body]").count();
    check(`${name} one live editing surface`, surfaces === 1, surfaces);
    check(`${name} surface has its name`, (await page.locator("[contenteditable=true][aria-label=Body]").getAttribute("aria-label")) === "Body", null);
    check(`${name} editor is ready`, await page.evaluate(() => window.__fw.readies >= 1 && !!window.__fw.editor), null);

    // The event contract (docs/EVENTS.md): the same five things, with the same timing, in every wrapper.
    await page.locator("[contenteditable=true][aria-label=Body]").click();
    await page.keyboard.press("End");
    await page.keyboard.press("Home");
    await page.waitForTimeout(80); // the page reports a moved caret as its own `selectionchange`, a task later
    check(`${name} focus is reported when the editor gains it`, await page.evaluate(() => window.__fw.events.includes("focus")), await page.evaluate(() => window.__fw.events));
    check(`${name} selection is reported with a selection`, await page.evaluate(() => window.__fw.events.includes("selection") && !window.__fw.events.includes("bad")), await page.evaluate(() => window.__fw.events));
    check(`${name} moving the caret is not a change`, await page.evaluate(() => window.__fw.changes.length === 0), await page.evaluate(() => window.__fw.changes));
    await page.evaluate(() => window.__fw.editor.setHtml("<p>one two three</p>"));
    check(`${name} replacing the document with setHtml is not a change`, await page.evaluate(() => window.__fw.changes.length === 0), await page.evaluate(() => window.__fw.changes));
    await page.locator("[contenteditable=true][aria-label=Body]").click();
    await page.keyboard.press("End");
    // Typing changes the document but not the bold button's state, so the button must not redraw.
    const before = await page.evaluate(() => window.__fw.commits());
    await page.keyboard.type("abcdefghijklmnopqrstuvwxy");
    const html = await page.evaluate(() => window.__fw.editor.getHtml());
    check(`${name} typing reaches the document`, html === "<p>one two threeabcdefghijklmnopqrstuvwxy</p>", html);
    const changes = await page.evaluate(() => window.__fw.changes.length);
    check(`${name} onChange reports edits`, changes >= 1, changes);
    check(`${name} and what it reports is the html`, await page.evaluate(() => window.__fw.changes.every((c) => typeof c === "string" && c.startsWith("<p>")) && window.__fw.changes.at(-1).includes("abcdefghijklmnopqrstuvwxy")), await page.evaluate(() => window.__fw.changes.slice(-2)));
    check(`${name} typing does not redraw the bold button`, (await page.evaluate(() => window.__fw.commits())) === before, { before, after: await page.evaluate(() => window.__fw.commits()) });

    // Selecting text does not change what bold reports, so nothing redraws; running bold turns it on, which redraws once.
    await page.keyboard.press("ControlOrMeta+a");
    await page.waitForTimeout(100);
    check(`${name} bold is available`, await page.locator("#bold").isEnabled(), null);
    check(`${name} selecting does not redraw the bold button`, (await page.evaluate(() => window.__fw.commits())) === before, await page.evaluate(() => window.__fw.commits()));
    await page.locator("#bold").click();
    await page.waitForTimeout(100);
    check(`${name} bold shows as on`, (await page.locator("#bold").getAttribute("aria-pressed")) === "true", null);
    check(`${name} one redraw for turning it on`, (await page.evaluate(() => window.__fw.commits())) === before + 1, await page.evaluate(() => window.__fw.commits()));
    check(`${name} bold reached the document`, (await page.evaluate(() => window.__fw.editor.getHtml())).includes("<strong>"), null);
    if (app === "svelte") check(`${name} Svelte's own derived store agrees`, await page.evaluate(() => window.__fw.extra.active() === true && window.__fw.extra.blocks() === 1), null);

    if (app === "angular-aot") {
      // Built ahead of time with no template compiler: the forms entry point works in the same page.
      check(`${name} runs with no template compiler and no errors`, errors.length === 0, errors);
      check(`${name} the control starts with its document`, await page.evaluate(() => [...document.querySelectorAll('[aria-label="Control"]')].some((e) => e.textContent === "control")), null);
      await page.locator('[aria-label="Control"]').click();
      await page.keyboard.press("ControlOrMeta+End");
      await page.keyboard.type("q");
      await page.waitForTimeout(100);
      check(`${name} typing in the controlled editor reaches the control`, await page.evaluate(() => window.__fw.control.value.includes("controlq") && window.__fw.control.dirty), await page.evaluate(() => window.__fw.control.value));
    }
    // Read-only and disabled (docs/guides/read-only.md), changed live through the wrapper's own props.
    const body = page.locator("[role=textbox][aria-label=Body]");
    const access = async (next) => { await page.evaluate((n) => window.__fw.access(n), next); await page.waitForTimeout(80); return body.evaluate((e) => ({ ce: e.getAttribute("contenteditable"), ro: e.getAttribute("aria-readonly"), dis: e.getAttribute("aria-disabled"), tab: e.getAttribute("tabindex") })); };
    const ro = await access({ readOnly: true });
    check(`${name} readOnly makes the editor read-only and keeps it in the tab order`, ro.ce === "false" && ro.ro === "true" && ro.dis === null && ro.tab === "0", ro);
    const dis = await access({ disabled: true });
    check(`${name} disabled makes it read-only, announced as disabled and out of the tab order`, dis.ce === "false" && dis.ro === null && dis.dis === "true" && dis.tab === null, dis);
    const both = await access({ readOnly: true, disabled: true });
    check(`${name} disabled wins over read-only`, both.ce === "false" && both.dis === "true" && both.tab === null, both);
    const back = await access({});
    check(`${name} turning both off makes it editable again`, back.ce === "true" && back.ro === null && back.dis === null && back.tab === null, back);
    if (app === "jquery") {
      const off = await page.locator("#host2 [data-rte-surface]").evaluate((e) => ({ ce: e.getAttribute("contenteditable"), dis: e.getAttribute("aria-disabled") }));
      check(`${name} the plugin's disabled option disables its editor`, off.ce === "false" && off.dis === "true", off);
    }
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await page.waitForTimeout(50);
    check(`${name} blur is reported when the editor loses the focus`, await page.evaluate(() => window.__fw.events.includes("blur")), await page.evaluate(() => window.__fw.events));
    await page.evaluate(() => window.__fw.destroy());
    await page.waitForTimeout(50);
    const left = await page.locator("[contenteditable=true]").count();
    check(`${name} nothing left after teardown`, left === 0, left);
    const noisy = errors.filter((e) => !/Download the React DevTools/.test(e));
    check(`${name} no page errors`, noisy.length === 0, noisy);
    check(`${name} no outside requests`, outside.length === 0, outside);
    await context.close();
  }
  await browser.close();
}
// --- the examples in the READMEs, run as written (see readme.mjs)
const watchLogs = `window.__logs = []; for (const k of ["log", "error", "warn"]) { const o = console[k]; console[k] = (...a) => { window.__logs.push(k + ": " + a.map(String).join(" ")); o.apply(console, a); }; }`;
const examples = {
  "rte-core": async (page, name) => {
    await typeAtEnd(page, name, "[contenteditable=true]", "x");
    check(`${name} the surface is named Body and typing reaches the subscriber`, (await page.getAttribute("[contenteditable=true]", "aria-label")) === "Body" && (await logs(page)).some((l) => l.startsWith("log:") && l.includes("x")), await logs(page));
  },
  "rte-headless": async (page, name) => {
    check(`${name} the toolbar is named, has one tab stop, and has the buttons`, await page.evaluate(() => { const bar = document.querySelector("[role=toolbar]"); return bar.getAttribute("aria-label") === "Formatting" && [...bar.querySelectorAll("button")].filter((b) => b.tabIndex === 0).length === 1 && bar.querySelectorAll("button").length > 5; }), "toolbar");
    await boldSelection(page, name, '[data-rte-item="bold"]');
  },
  "rte-element": async (page, name) => {
    await typeAtEnd(page, name, "rte-editor [contenteditable=true]", "x");
    check(`${name} the element is defined and its change event carries the html`, (await page.evaluate(() => !!customElements.get("rte-editor"))) && (await logs(page)).some((l) => l.startsWith("log:") && l.includes("<p>") && l.includes("x")), await logs(page));
  },
  "rte-icons": async (page, name) => {
    check(`${name} the button shows the icon and the count of icons is logged`, (await page.evaluate(() => !!document.querySelector("button svg"))) && (await logs(page)).some((l) => /^log: \d+ icons/.test(l) && Number(l.split(" ")[1]) >= 20), await logs(page));
  },
  "rte-ui": async (page, name) => {
    await styledInterface(page, name, "rgb(255, 255, 255)", "light");
  },
  "rte-themes": async (page, name) => {
    await styledInterface(page, name, "rgb(16, 21, 29)", "dark");
  },
  "rte-react": async (page, name) => { await framework(page, name); },
  "rte-vue": async (page, name) => { await framework(page, name); },
  "rte-svelte": async (page, name) => { await framework(page, name); },
  "rte-angular": async (page, name) => { await framework(page, name); },
  "rte-jquery": async (page, name) => {
    await typeAtEnd(page, name, "rte-editor [contenteditable=true]", "x");
    check(`${name} the plugin builds the editor and rte:change hands over the html`, (await logs(page)).some((l) => l.startsWith("log:") && l.includes("<p>Hello") && l.includes("x")), await logs(page));
  },
};
const logs = (page) => page.evaluate(() => window.__logs);
async function typeAtEnd(page, name, selector, text) {
  await page.locator(selector).first().click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type(text);
  await page.waitForTimeout(100);
}
async function boldSelection(page, name, button) {
  await page.locator("[contenteditable=true]").first().click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.waitForTimeout(80);
  await page.click(button);
  await page.waitForTimeout(100);
  check(`${name} the Bold button bolds the selection`, await page.evaluate(() => document.querySelector("[contenteditable=true]").innerHTML.includes("<strong>")), await page.evaluate(() => document.querySelector("[contenteditable=true]").innerHTML));
}
async function styledInterface(page, name, background, theme) {
  await typeAtEnd(page, name, "[contenteditable=true]", "x");
  check(`${name} the interface is built with the ${theme} theme and typing is reported`, await page.evaluate(([bg, t]) => { const root = document.querySelector(".rte-root"); return !!root && root.getAttribute("data-rte-theme") === t && getComputedStyle(root).backgroundColor === bg && !!root.querySelector("[role=toolbar]"); }, [background, theme]) && (await logs(page)).some((l) => l.startsWith("log:") && l.includes("x")), await logs(page));
}
async function framework(page, name) {
  await typeAtEnd(page, name, "[contenteditable=true]", "x");
  check(`${name} the editor is named Body and typing is reported`, (await page.getAttribute("[contenteditable=true]", "aria-label")) === "Body" && (await logs(page)).some((l) => l.startsWith("log:") && l.includes("Hello") && l.includes("x")), await logs(page));
  await page.keyboard.press("ControlOrMeta+a");
  await page.waitForTimeout(80);
  await page.locator("button", { hasText: "Bold" }).click();
  await page.waitForTimeout(100);
  check(`${name} the Bold button runs the command and shows it on`, (await page.locator("button", { hasText: "Bold" }).getAttribute("aria-pressed")) === "true" && (await page.evaluate(() => document.querySelector("[contenteditable=true]").innerHTML.includes("<strong>"))), await page.evaluate(() => document.querySelector("[contenteditable=true]").innerHTML));
}
for (const [engine, type] of engines) {
  const browser = await type.launch();
  for (const [pkg, test] of Object.entries(examples)) {
    const name = `${engine} README ${pkg}`;
    const context = await browser.newContext({ permissions: [] });
    await context.addInitScript(watchLogs);
    const outside = [];
    await context.route("**/*", (route) => {
      const url = route.request().url();
      if (/^(http:\/\/127\.0\.0\.1|data:|blob:|about:)/.test(url)) return route.continue();
      outside.push(url.slice(0, 80));
      return route.abort();
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
    await page.goto(new URL(`/frameworks/dist/readme-${pkg}.html`, base).href);
    await page.waitForTimeout(400);
    await test(page, name);
    const problems = [...errors, ...(await logs(page)).filter((l) => l.startsWith("error:"))];
    check(`${name} runs without an error`, problems.length === 0, problems);
    check(`${name} asks for nothing from outside`, outside.length === 0, outside);
    await context.close();
  }
  await browser.close();
}

// --- <rte-ui> used from React, Vue, Angular and Svelte templates: the attributes come from the framework's state
for (const [engine, type] of engines) {
  const browser = await type.launch();
  for (const app of ["ui-react", "ui-vue", "ui-angular", "ui-svelte"]) {
    const name = `${engine} ${app}`;
    const context = await browser.newContext();
    const outside = [];
    await context.route("**/*", (route) => {
      const url = route.request().url();
      if (/^(http:\/\/127\.0\.0\.1|data:|blob:|about:)/.test(url)) return route.continue();
      outside.push(url.slice(0, 80));
      return route.abort();
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
    await page.goto(new URL(`/frameworks/dist/${app}.html`, base).href);
    await page.waitForFunction("window.__fw && window.__fw.ready === true");
    const count = (sel) => page.locator(sel).count();
    await page.waitForSelector("rte-editor [data-rte-part=toolbar]");
    check(`${name} the interface is built inside the editor element, once`, (await count("rte-editor > [data-rte-part=toolbar] [data-rte-item=bold]")) === 1 && (await count("rte-editor [contenteditable=true][aria-label=Body]")) === 1, null);
    check(`${name} the theme attribute from the template is in effect`, (await page.getAttribute("rte-editor", "data-rte-theme")) === "light", await page.getAttribute("rte-editor", "data-rte-theme"));
    await page.locator("rte-editor [contenteditable=true]").click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.waitForTimeout(300);
    check(`${name} the selection-toolbar attribute from the template shows the bar over a selection`, await page.evaluate(() => { const b = document.querySelector("rte-editor [data-rte-part=floating]"); return !!b && !b.hidden; }), null);
    await page.click("rte-editor [data-rte-part=floating] [data-rte-item=bold]");
    await page.waitForTimeout(100);
    check(`${name} a control in the bar formats the selection`, (await page.evaluate(() => document.querySelector("rte-editor").value)).includes("<strong>"), await page.evaluate(() => document.querySelector("rte-editor").value));
    await page.click("#flip");
    await page.waitForTimeout(100);
    check(`${name} changing the state in the framework restyles without rebuilding or losing the document`, (await page.getAttribute("rte-editor", "data-rte-theme")) === "dark" && (await count("rte-editor [data-rte-part=toolbar]")) === 1 && (await page.evaluate(() => document.querySelector("rte-editor").value)).includes("<strong>"), null);
    check(`${name} runs without an error`, errors.length === 0, errors);
    check(`${name} asks for nothing from outside`, outside.length === 0, outside);
    await context.close();
  }
  await browser.close();
}

// --- Angular forms: the value accessor against the real @angular/forms, with a reactive control and an ngModel
for (const [engine, type] of engines) {
  const browser = await type.launch();
  const name = `${engine} angular forms`;
  const context = await browser.newContext();
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
  await page.goto(new URL("/frameworks/dist/angular-forms.html", base).href);
  await page.waitForFunction("window.__fw && window.__fw.ready === true");
  await page.waitForTimeout(100);
  const surface = (label) => page.locator(`[role=textbox][aria-label="${label}"]`);
  const html = (label) => surface(label).evaluate((el) => el.innerHTML.replace(/ data-rte(-[a-z]+)?="[^"]*"/g, ""));
  check(`${name} the control's value is the starting document`, (await html("Control")).includes("control"), await html("Control"));
  check(`${name} the model's value is the starting document`, (await html("Model")).includes("model"), await html("Model"));
  check(`${name} setting the starting document did not count as a change`, await page.evaluate(() => window.__fw.values.length === 0 && window.__fw.control.dirty === false), await page.evaluate(() => window.__fw.values));
  check(`${name} the control is not touched before the editor is left`, await page.evaluate(() => window.__fw.control.touched === false), null);
  await surface("Control").click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type("xyz");
  await page.waitForTimeout(100);
  check(`${name} typing reaches the control as html, and the control is dirty`, await page.evaluate(() => window.__fw.control.value.includes("controlxyz") && window.__fw.control.value.startsWith("<p>") && window.__fw.control.dirty), await page.evaluate(() => window.__fw.control.value));
  await page.evaluate(() => window.__fw.control.setValue("<p>from code</p>"));
  await page.waitForTimeout(100);
  check(`${name} setting the control writes the editor, without echoing a change`, (await html("Control")).includes("from code") && (await page.evaluate(() => window.__fw.values.at(-1))) === "<p>from code</p>", await html("Control"));
  const seen = await page.evaluate(() => window.__fw.values.length);
  await page.waitForTimeout(100);
  check(`${name} and nothing more arrives afterwards`, (await page.evaluate(() => window.__fw.values.length)) === seen, seen);
  await page.evaluate(() => window.__fw.control.disable());
  await page.waitForTimeout(100);
  check(`${name} a disabled control makes the editor disabled`, (await surface("Control").getAttribute("contenteditable")) === "false" && (await surface("Control").getAttribute("aria-disabled")) === "true" && (await surface("Control").getAttribute("tabindex")) === null, null);
  await page.evaluate(() => window.__fw.control.enable());
  await page.waitForTimeout(100);
  check(`${name} and enabling it makes it editable again`, (await surface("Control").getAttribute("contenteditable")) === "true" && (await surface("Control").getAttribute("aria-disabled")) === null, null);
  await page.evaluate(() => window.__fw.control.markAsUntouched());
  await surface("Control").click();
  await page.waitForTimeout(50);
  await surface("Model").click();
  check(`${name} leaving the editor touches the control`, await page.evaluate(() => window.__fw.control.touched === true), null);
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type("m");
  await page.waitForTimeout(100);
  check(`${name} ngModel follows typing`, await page.evaluate(() => window.__fw.model().includes("modelm")), await page.evaluate(() => window.__fw.model()));
  await page.evaluate(() => window.__fw.model.set("<p>set model</p>"));
  await page.waitForTimeout(150);
  check(`${name} and writes the editor when the model is set`, (await html("Model")).includes("set model"), await html("Model"));
  await page.evaluate(() => window.__fw.destroy());
  await page.waitForTimeout(50);
  check(`${name} nothing left after teardown`, (await page.locator("[contenteditable=true]").count()) === 0, null);
  check(`${name} no page errors`, errors.length === 0, errors);
  await browser.close();
}

// --- leaks: each wrapper mounts and unmounts an editor many times through its own framework (the app's `cycle`), and nothing may be left on the
// page (probe: tools/leak/probe.mjs; docs/LEAKS.md). The page's own editor stays mounted throughout, so what is counted is the growth.
for (const [engine, type] of engines) {
  const browser = await type.launch();
  for (const app of apps) {
    const name = `${engine} ${app}`;
    const context = await browser.newContext();
    await context.addInitScript(probeScript);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e).slice(0, 160)));
    await page.goto(new URL(`/frameworks/dist/${app}.html`, base).href);
    await page.waitForFunction("window.__fw && window.__fw.ready === true");
    const count = app.startsWith("angular") ? 30 : 100;
    await page.evaluate(() => window.__fw.cycle(5));
    await settle(page);
    const before = await snapshot(page);
    await page.evaluate((n) => window.__fw.cycle(n), count);
    await settle(page);
    const after = await snapshot(page);
    check(`${name} leaks nothing over ${count} mounts and unmounts`, growth(before, after).length === 0, { before, after, grew: growth(before, after) });
    check(`${name} no page error during the leak walk`, errors.length === 0, errors);
    await context.close();
  }
  await browser.close();
}

console.log(`framework checks: ${passes} passed, ${failures} failed`);
// With RTE_RESULTS set to a file, the framework versions this folder pins and how the run went, for the compatibility matrix (tools/compat-matrix.mjs).
if (process.env.RTE_RESULTS) {
  const pinned = JSON.parse(readFileSync(new URL("package.json", import.meta.url), "utf8")).devDependencies;
  const results = { kind: "framework-checks", versions: pinned, passed: passes, failed: failures, ...provenance() };
  writeFileSync(process.env.RTE_RESULTS, `${JSON.stringify(results, null, 2)}\n`);
}
process.exit(failures ? 1 : 0);
