// Builds a starter, serves the build, and checks it in Chromium: the editor appears, typing reaches the page's own output, and the page
// asks for nothing from outside and throws nothing. Run with the network off (run.sh does that):
//   RTE_PLAYWRIGHT=<node_modules folder that has playwright> node tools/starters/smoke.mjs <installed starter folder>
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { resolve } from "node:path";

const folder = resolve(process.argv[2] ?? "");
const require = createRequire(`${process.env.RTE_PLAYWRIGHT}/`);
const { chromium } = require("playwright");

const run = (args, options = {}) => spawnSync("pnpm", args, { cwd: folder, encoding: "utf8", ...options });

/** A free port on the loopback. */
const freePort = () => new Promise((resolvePort, reject) => {
  const server = createServer();
  server.on("error", reject);
  server.listen(0, "127.0.0.1", () => { const { port } = server.address(); server.close(() => resolvePort(port)); });
});

let server;
let problems = [];
const fail = (message) => problems.push(message);
try {
  const build = run(["run", "build"]);
  if (build.status !== 0) {
    console.error(`${build.stdout}\n${build.stderr}`);
    throw new Error("the build failed");
  }
  const port = await freePort();
  server = spawn("pnpm", ["run", "start"], { cwd: folder, env: { ...process.env, PORT: String(port), HOST: "127.0.0.1" }, stdio: ["ignore", "pipe", "pipe"], detached: true });
  let log = "";
  server.stdout.on("data", (d) => { log += d; });
  server.stderr.on("data", (d) => { log += d; });
  const url = `http://127.0.0.1:${port}/`;
  let up = false;
  for (let i = 0; i < 150 && !up; i++) {
    try { up = (await fetch(url)).ok; } catch { await new Promise((r) => setTimeout(r, 200)); }
  }
  if (!up) throw new Error(`the server did not answer at ${url}:\n${log}`);

  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  const outside = [];
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
  await page.route("**/*", (route) => {
    const u = route.request().url();
    if (/^(http:\/\/127\.0\.0\.1|data:|blob:|about:)/.test(u)) return route.continue();
    outside.push(u.slice(0, 80));
    return route.abort();
  });
  await page.goto(url);
  const surface = page.locator('[contenteditable="true"]').first();
  await surface.waitFor({ state: "visible", timeout: 15000 });
  const before = await page.locator("#html").textContent();
  await surface.click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type(" and then some");
  await page.waitForFunction(() => document.querySelector("#html")?.textContent?.includes("and then some"), null, { timeout: 5000 }).catch(() => undefined);
  const after = await page.locator("#html").textContent();
  if (!before?.includes("Start here")) fail(`the page's output did not start with the starting content: ${JSON.stringify(before)}`);
  if (!after?.includes("and then some")) fail(`typing did not reach the page's output: ${JSON.stringify(after)}`);
  // A starter whose page is rendered by a server also posts the form: what was typed must come back as what the server saved.
  if (await page.locator("#saved").count() > 0) {
    await Promise.all([page.waitForNavigation({ timeout: 10000 }), page.getByRole("button", { name: "Save", exact: true }).click()]);
    const saved = await page.locator("#saved").textContent();
    if (!saved?.includes("and then some")) fail(`the posted form was not saved by the server: ${JSON.stringify(saved)}`);
  }
  if (errors.length > 0) fail(`the page reported errors: ${JSON.stringify(errors)}`);
  if (outside.length > 0) fail(`the page asked for something outside its own server: ${JSON.stringify(outside)}`);
  await browser.close();
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
} finally {
  if (server?.pid) try { process.kill(-server.pid); } catch { /* it has already stopped */ }
}
if (problems.length > 0) {
  console.error(`starter ${process.env.STARTER_NAME ?? folder}:\n  ${problems.join("\n  ")}`);
  process.exit(1);
}
console.log(`starter ok: ${process.env.STARTER_NAME ?? folder}`);
