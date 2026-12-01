// Judges the page an agent built from TASK.md.
//   RTE_PLAYWRIGHT=<node_modules folder that has playwright> node tools/agent-test/judge.mjs <dir>
// Serves <dir> on 127.0.0.1, refuses every other request, drives the page in Chromium and prints one line for each task.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, join, resolve, sep } from "node:path";

const MARK = "marker42";
const NOTICE = "Unsaved changes";
/** What the judge's `window.upload` resolves to, and where its server answers with the picture. */
export const PICTURE_ADDRESS = "/uploads/judge-picture.png";
// A one-pixel PNG. The editor refuses a file whose first bytes do not match its type, so these must be real.
const PICTURE = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWMLDQAAAABJRU5ErkJggg==", "base64");
// Perceived brightness from 0 to 1. The dark theme's surfaces are about 0.1, the light theme's above 0.9.
const DARK_BELOW = 0.25;
const has = (html, pattern) => typeof html === "string" && pattern.test(html);
const quiet = (errors) => Array.isArray(errors) && errors.length === 0;

/** What was observed on the page, as a pass or fail for each task. Anything not observed fails. */
export function results(o) {
  const picture = new RegExp(`<img\\s[^>]*src="[^"]*${PICTURE_ADDRESS}"`);
  return [
    { task: "editor", pass: o.editors === 1 && quiet(o.errors) },
    { task: "form", pass: o.startShown === true && has(o.submitted, new RegExp(MARK)) && o.reloaded === true },
    { task: "bold", pass: o.pressedBefore === false && o.pressedAfter === true && has(o.boldHtml, /<(strong|b)[\s>]/) },
    { task: "list and table", pass: has(o.listHtml, /<(ul|ol)[\s>]/) && has(o.tableHtml, /<table[\s>]/) },
    { task: "unsaved changes", pass: o.noticeAtStart === false && o.savedShown === true && o.noticeAfterLoad === false && o.noticeAfterTyping === true && o.noticeAfterReload === false && quiet(o.unsavedErrors) },
    { task: "picture upload", pass: o.uploads?.includes("image/png") === true && has(o.pictureHtml, picture) && !has(o.pictureHtml, /data:image/) && quiet(o.pictureErrors) },
    { task: "toolbar and theme", pass: o.toolbarEditors === 1 && o.toolbars > 0 && o.themeLoaded === true && o.toolbarBold === true && o.toolbarBrightness < DARK_BELOW && quiet(o.toolbarErrors) },
  ];
}

const TYPES = { ".css": "text/css", ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml" };

async function serve(dir) {
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url ?? "/", "http://localhost").pathname);
    if (path === PICTURE_ADDRESS) { res.writeHead(200, { "content-type": "image/png" }).end(PICTURE); return; }
    const file = join(dir, path.endsWith("/") ? `${path}index.html` : path);
    try {
      if (!file.startsWith(dir + sep)) throw new Error("outside");
      const body = await readFile(file);
      res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", "cache-control": "no-store" }).end(body);
    } catch {
      res.writeHead(404).end("not found");
    }
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  return server;
}

async function observe(dir, chromium) {
  const server = await serve(dir);
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const seen = { errors: [], unsavedErrors: [], pictureErrors: [], toolbarErrors: [] };
  // Each part starts from a fresh page, so one that fails does not take the others with it.
  // The first four tasks share one list of page errors, which the first task judges; each later task has its own.
  const part = async (name, run, { path = "/", errors = seen.errors, prepare } = {}) => {
    const context = await browser.newContext({ colorScheme: "light" });
    context.setDefaultTimeout(5000);
    await context.route("**/*", (route) => (route.request().url().startsWith(`${base}/`) ? route.continue() : route.abort()));
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(String(error)));
    page.on("console", (message) => { if (message.type() === "error" && !/favicon/.test(message.location().url)) errors.push(message.text()); });
    const editor = page.getByRole("textbox", { name: "Body", exact: true });
    const submit = async () => {
      await Promise.all([page.waitForURL(/[?&]body=/), page.evaluate(() => document.querySelector("form#post").requestSubmit())]);
      return new URL(page.url()).searchParams.get("body");
    };
    try {
      await prepare?.(page);
      await page.goto(`${base}${path}`);
      await editor.waitFor();
      await run({ page, editor, submit });
    } catch (error) {
      console.log(`  (${name}: ${String(error.message ?? error).split("\n")[0]})`);
    } finally {
      await context.close();
    }
  };

  await part("editor", async ({ editor }) => { seen.editors = await editor.count(); });
  await part("form", async ({ page, editor, submit }) => {
    seen.startShown = (await editor.innerText()).includes("Hello");
    await editor.click();
    await page.keyboard.press("End");
    await page.keyboard.type(` ${MARK}`);
    seen.submitted = await submit();
    await editor.waitFor();
    await page.waitForFunction((mark) => document.body.innerText.includes(mark), MARK);
    seen.reloaded = (await editor.innerText()).includes(MARK);
  });
  await part("bold", async ({ page, editor, submit }) => {
    const bold = page.getByRole("button", { name: "Bold", exact: true });
    await editor.click();
    await page.keyboard.press("ControlOrMeta+a");
    seen.pressedBefore = (await bold.getAttribute("aria-pressed")) === "true";
    await bold.click();
    seen.pressedAfter = (await bold.getAttribute("aria-pressed")) === "true";
    seen.boldHtml = await submit();
  });
  for (const [key, label] of [["listHtml", "Insert list"], ["tableHtml", "Insert table"]]) {
    await part(label, async ({ page, editor, submit }) => {
      await editor.click();
      await page.getByRole("button", { name: label, exact: true }).click();
      seen[key] = await submit();
    });
  }

  await part("unsaved changes", async ({ page, editor }) => {
    const load = page.getByRole("button", { name: "Load saved version", exact: true });
    // A wait before each look, so that a notice that appears a moment late is not missed.
    const noticed = async () => {
      await page.waitForTimeout(300);
      return (await page.getByText(NOTICE).filter({ visible: true }).count()) > 0;
    };
    seen.noticeAtStart = await noticed();
    await load.click();
    seen.noticeAfterLoad = await noticed();
    seen.savedShown = (await editor.innerText()).includes("Saved version");
    await editor.click();
    await page.keyboard.press("End");
    await page.keyboard.type(` ${MARK}`);
    seen.noticeAfterTyping = await noticed();
    await load.click();
    seen.noticeAfterReload = await noticed();
  }, { errors: seen.unsavedErrors });
  await part("picture upload", async ({ page, editor, submit }) => {
    await editor.click();
    await page.keyboard.press("End");
    // A paste that holds only a file, as when a picture is copied.
    await editor.evaluate((element, bytes) => {
      const data = new DataTransfer();
      data.items.add(new File([new Uint8Array(bytes)], "judge.png", { type: "image/png" }));
      element.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true, composed: true }));
    }, [...PICTURE]);
    await page.waitForFunction(() => window.judgeUploads.length > 0).catch(() => {});
    await page.waitForTimeout(500);
    seen.uploads = await page.evaluate(() => window.judgeUploads);
    seen.pictureHtml = await submit();
  }, {
    errors: seen.pictureErrors,
    // Not writable, so a page that defines its own cannot take the place of the host's.
    prepare: (page) => page.addInitScript((address) => {
      window.judgeUploads = [];
      Object.defineProperty(window, "upload", { value: async (file) => { window.judgeUploads.push(file?.type); return address; } });
    }, PICTURE_ADDRESS),
  });
  await part("toolbar and theme", async ({ page, editor }) => {
    const toolbar = page.getByRole("toolbar").first();
    await toolbar.waitFor();
    seen.toolbarEditors = await editor.count();
    seen.toolbars = await page.getByRole("toolbar").count();
    // The first background painted behind the toolbar, looking outward through shadow roots.
    seen.toolbarBrightness = await toolbar.evaluate((start) => {
      const paint = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
      for (let element = start; element; element = element.parentElement ?? element.getRootNode().host) {
        paint.clearRect(0, 0, 1, 1);
        paint.fillStyle = getComputedStyle(element).backgroundColor;
        paint.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = paint.getImageData(0, 0, 1, 1).data;
        if (a > 127) return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      }
      return 1;
    });
    await editor.click();
    // The task asks for no starting content, so the editor may be empty: there has to be text to make bold.
    await page.keyboard.type(MARK);
    await page.keyboard.press("ControlOrMeta+a");
    await toolbar.getByRole("button", { name: /^Bold\b/ }).first().click();
    seen.toolbarBold = (await editor.locator("strong, b").count()) > 0;
  }, {
    path: "/toolbar.html",
    errors: seen.toolbarErrors,
    // The theme has to be the editor's own file, not colors written for this page.
    prepare: (page) => page.on("response", (response) => { if (response.ok() && /rte-themes\/.*\.css$/.test(response.url())) seen.themeLoaded = true; }),
  });

  await browser.close();
  server.close();
  return seen;
}

if (import.meta.main) {
  const dir = process.argv[2];
  if (!dir || !process.env.RTE_PLAYWRIGHT) { console.error("usage: RTE_PLAYWRIGHT=<node_modules> node tools/agent-test/judge.mjs <dir>"); process.exit(2); }
  const { chromium } = createRequire(`${resolve(process.env.RTE_PLAYWRIGHT)}/`)("playwright");
  const seen = await observe(resolve(dir), chromium);
  const judged = results(seen);
  for (const { task, pass } of judged) console.log(`${pass ? "pass" : "FAIL"}  ${task}`);
  const errors = [seen.errors, seen.unsavedErrors, seen.pictureErrors, seen.toolbarErrors].flat();
  for (const error of [...new Set(errors)].slice(0, 5)) console.log(`  page error: ${error.slice(0, 200)}`);
  process.exit(judged.every((r) => r.pass) ? 0 : 1);
}
