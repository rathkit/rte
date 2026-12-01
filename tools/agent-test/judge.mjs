// Judges the page an agent built from TASK.md.
//   RTE_PLAYWRIGHT=<node_modules folder that has playwright> node tools/agent-test/judge.mjs <dir>
// Serves <dir> on 127.0.0.1, refuses every other request, drives the page in Chromium and prints one line for each task.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, join, resolve, sep } from "node:path";

const MARK = "marker42";
const has = (html, pattern) => typeof html === "string" && pattern.test(html);

/** What was observed on the page, as a pass or fail for each task. Anything not observed fails. */
export function results(o) {
  return [
    { task: "editor", pass: o.editors === 1 && Array.isArray(o.errors) && o.errors.length === 0 },
    { task: "form", pass: o.startShown === true && has(o.submitted, new RegExp(MARK)) && o.reloaded === true },
    { task: "bold", pass: o.pressedBefore === false && o.pressedAfter === true && has(o.boldHtml, /<(strong|b)[\s>]/) },
    { task: "list and table", pass: has(o.listHtml, /<(ul|ol)[\s>]/) && has(o.tableHtml, /<table[\s>]/) },
  ];
}

const TYPES = { ".css": "text/css", ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml" };

async function serve(dir) {
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url ?? "/", "http://localhost").pathname);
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
  const seen = { errors: [] };
  // Each part starts from a fresh page, so one that fails does not take the others with it.
  const part = async (name, run) => {
    const context = await browser.newContext();
    context.setDefaultTimeout(5000);
    await context.route("**/*", (route) => (route.request().url().startsWith(`${base}/`) ? route.continue() : route.abort()));
    const page = await context.newPage();
    page.on("pageerror", (error) => seen.errors.push(String(error)));
    page.on("console", (message) => { if (message.type() === "error" && !/favicon/.test(message.location().url)) seen.errors.push(message.text()); });
    const editor = page.getByRole("textbox", { name: "Body", exact: true });
    const submit = async () => {
      await Promise.all([page.waitForURL(/[?&]body=/), page.evaluate(() => document.querySelector("form#post").requestSubmit())]);
      return new URL(page.url()).searchParams.get("body");
    };
    try {
      await page.goto(`${base}/`);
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
  for (const error of [...new Set(seen.errors)].slice(0, 5)) console.log(`  page error: ${error.slice(0, 200)}`);
  process.exit(judged.every((r) => r.pass) ? 0 : 1);
}
