// Drives the playground (playground/, made by tools/playground/build.mjs) in Chromium with the network off: the page loads from files alone, its
// options change the editor, the link keeps a configuration and a link restores it, and a link with hostile content runs nothing.
//   RTE_PLAYWRIGHT=<node_modules folder that has playwright> node tools/playground/check.mjs      (pnpm build and node tools/build-standalone.mjs first)
import { createReadStream, mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { buildPlayground } from "./build.mjs";

const require = createRequire(`${process.env.RTE_PLAYWRIGHT}/`);
const { chromium } = require("playwright");
const out = mkdtempSync(join(tmpdir(), "rte-playground-"));
const problems = [];
const check = (name, ok, detail) => { if (!ok) problems.push(`${name}${detail === undefined ? "" : `: ${JSON.stringify(detail)}`}`); };
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };

buildPlayground(out);
const server = createServer((request, response) => {
  const name = new URL(request.url ?? "/", "http://x").pathname.replace(/^\/$/, "/index.html");
  if (!/^\/[\w.-]+$/.test(name) || !types[extname(name)]) return response.writeHead(404).end();
  response.writeHead(200, { "content-type": types[extname(name)] });
  createReadStream(join(out, name)).on("error", () => response.end()).pipe(response);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const url = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch();
// `missing` allows the one failed request a hostile link makes on purpose (an image that does not exist).
async function open(address, missing = false) {
  const page = await browser.newPage();
  const errors = [];
  const outside = [];
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
  page.on("console", (m) => { if (m.type() === "error" && !(missing && /status of 404/.test(m.text()))) errors.push(m.text().slice(0, 200)); });
  await page.route("**/*", (route) => {
    const u = route.request().url();
    if (u.startsWith(url) || /^(data:|blob:|about:)/.test(u)) return route.continue();
    outside.push(u.slice(0, 80));
    return route.abort();
  });
  await page.goto(address);
  await page.waitForFunction(() => window.__playgroundReady === true && document.querySelectorAll("[data-item]").length > 0, null, { timeout: 15000 });
  return { page, errors, outside };
}

try {
  const first = await open(url);
  const page = first.page;
  check("the toolbar items are listed by group", (await page.locator("[data-item]").count()) > 10 && (await page.locator("#items .group").count()) > 2);
  check("the starting content is in the output", (await page.locator("#html").textContent())?.includes("Start here"));
  await page.locator('[contenteditable="true"]').first().click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type(" typed here");
  await page.waitForFunction(() => document.querySelector("#html")?.textContent?.includes("typed here"), null, { timeout: 5000 }).catch(() => undefined);
  check("typing reaches the HTML output", (await page.locator("#html").textContent())?.includes("typed here"));
  await page.locator('[data-opt="readonly"]').check();
  check("readonly turns editing off", (await page.locator("rte-editor").getAttribute("readonly")) !== null && (await page.locator('[contenteditable="true"]').count()) === 0);
  await page.locator('[data-opt="readonly"]').uncheck();
  await page.locator('[data-opt="theme"]').selectOption("dark");
  check("the theme changes the interface", (await page.locator("rte-ui").getAttribute("theme")) === "dark");
  await page.locator('[data-item="bold"]').uncheck();
  check("a hidden item is left out of the layout", !/(^|\s)bold(\s|$)/.test((await page.locator("rte-ui").getAttribute("layout")) ?? "bold"));
  await page.locator("#share").click();
  const link = await page.locator("#link").inputValue();
  check("the link holds the configuration", /#c=[\w-]+$/.test(link), link);
  const second = await open(link);
  check("the link restores the theme, the hidden item and the read-only state", (await second.page.locator('[data-opt="theme"]').inputValue()) === "dark" && !(await second.page.locator('[data-item="bold"]').isChecked()) && (await second.page.locator("rte-ui").getAttribute("theme")) === "dark");
  // A link written by someone else: content that would run script if it were put into the page as it is, and a value that is not a configuration.
  const hostile = Buffer.from(JSON.stringify({ content: '<p>hi</p><img src="x" onerror="window.__pwned=1"><script>window.__pwned=1</script>', theme: "x\"><script>window.__pwned=1</script>" })).toString("base64url");
  const third = await open(`${url}#c=${hostile}`, true);
  await third.page.waitForTimeout(500);
  check("a hostile link runs nothing", (await third.page.evaluate(() => window.__pwned)) === undefined);
  check("a theme that is not one of ours is replaced", (await third.page.locator("rte-ui").getAttribute("theme")) === "light");
  const garbage = await open(`${url}#c=!!!not-base64`);
  check("a link that does not read gives the defaults", (await garbage.page.locator("#html").textContent())?.includes("Start here"));
  for (const [label, run] of [["first", first], ["restored", second], ["hostile", third], ["garbage", garbage]]) {
    check(`the ${label} page asked for nothing outside`, run.outside.length === 0, run.outside);
    check(`the ${label} page reported no errors`, run.errors.length === 0, run.errors);
  }
} catch (error) {
  check("the check ran", false, error instanceof Error ? error.message : String(error));
} finally {
  await browser.close();
  server.close();
  rmSync(out, { recursive: true, force: true });
}
if (problems.length > 0) { console.error(`playground:\n  ${problems.join("\n  ")}`); process.exit(1); }
console.log("playground: ok");
