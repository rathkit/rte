// The fuzzer (roadmap 7.2, docs/FUZZING.md): random and mutated input for HTML import, paste, Markdown, SVG cleaning and URL
// checking, with the oracles in targets.mjs. Zero dependencies: Node's own worker threads, a seeded generator, and a corpus in
// the repository (tools/fuzz/corpus/<target>/) that the mutations start from.
//   node tools/fuzz/fuzz.mjs [--seconds 30] [--seed <n>] [--target html,svg]
// A finding is a thrown error, output that breaks an oracle, a call that takes longer than the time limit, or a heap that keeps
// growing. Each one is saved in tools/fuzz/crashes/ as the input that caused it (fuzz.test.mjs then replays it with the tests,
// so it fails until the bug is fixed) and the run fails.
// Hangs: the inputs run in a worker thread that reports each input before it runs it; one that does not come back within the
// limit is saved and the worker is stopped.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";

const here = import.meta.dirname;
export const SLOW_MS = 2000;
/** Heap growth over a run that counts as a leak, measured after a collection, once the warm-up is over. */
export const LEAK_BYTES = 32 * 1024 * 1024;

/** The corpus inputs of one target. HTML and paste also start from the HTML of the paste fixtures (fixtures/paste). */
export function corpus(target) {
  const dir = join(here, "corpus", target);
  const own = existsSync(dir) ? readdirSync(dir).sort().map((f) => readFileSync(join(dir, f), "utf8")) : [];
  if (target !== "html" && target !== "paste") return own;
  const fixtures = join(here, "..", "..", "fixtures", "paste");
  const captured = existsSync(fixtures) ? readdirSync(fixtures).filter((f) => f.endsWith(".json")).sort().map((f) => JSON.parse(readFileSync(join(fixtures, f), "utf8")).payloads?.["text/html"]).filter((h) => typeof h === "string") : [];
  return [...own, ...captured];
}

/** The saved findings: [file, target, input]. A file is named <target>-<hash>.txt. */
export function crashes() {
  const dir = join(here, "crashes");
  return existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".txt")).sort().map((f) => [f, f.split("-")[0], readFileSync(join(dir, f), "utf8")]) : [];
}

async function work({ target, seed, seconds }) {
  const { targets, rng, mutate } = await import("./targets.mjs");
  setFlagsFromString("--expose-gc");
  const gc = runInNewContext("gc");
  const t = targets[target];
  const r = rng(seed);
  const seeds = corpus(target);
  const end = Date.now() + seconds * 1000;
  let runs = 0;
  let heapStart = 0;
  let heapMax = 0;
  while (Date.now() < end) {
    const input = seeds.length > 0 && r() < 0.5 ? mutate(r, seeds[Math.floor(r() * seeds.length)], target) : r() < 0.5 ? t.generate(r) : mutate(r, t.generate(r), target);
    parentPort.postMessage({ kind: "input", input });
    const started = performance.now();
    let problem;
    try {
      problem = t.run(input);
    } catch (error) {
      problem = `threw: ${error instanceof Error ? error.stack : String(error)}`;
    }
    const ms = performance.now() - started;
    if (!problem && ms > SLOW_MS) problem = `took ${ms.toFixed(0)} ms for ${input.length} characters`;
    if (problem) parentPort.postMessage({ kind: "finding", input, problem });
    runs++;
    if (runs % 2000 === 0) {
      gc();
      const used = process.memoryUsage().heapUsed;
      if (runs === 2000) heapStart = used;
      else heapMax = Math.max(heapMax, used);
    }
  }
  const grew = heapStart && heapMax ? heapMax - heapStart : 0;
  if (grew > LEAK_BYTES) parentPort.postMessage({ kind: "finding", input: "", problem: `the heap grew by ${(grew / 1048576).toFixed(1)} MB over ${runs} inputs` });
  parentPort.postMessage({ kind: "done", runs, grew });
}

function runTarget(target, seed, seconds) {
  return new Promise((resolve) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { target, seed, seconds } });
    const findings = [];
    let current = "";
    let last = Date.now();
    let runs = 0;
    let grew = 0;
    const watch = setInterval(() => {
      if (Date.now() - last > SLOW_MS * 5) {
        findings.push({ input: current, problem: `no answer within ${SLOW_MS * 5} ms (a hang) for ${current.length} characters` });
        clearInterval(watch);
        void worker.terminate();
      }
    }, 250);
    worker.on("message", (m) => {
      last = Date.now();
      if (m.kind === "input") current = m.input;
      else if (m.kind === "finding") findings.push(m);
      else if (m.kind === "done") { runs = m.runs; grew = m.grew; }
    });
    worker.on("error", (error) => findings.push({ input: current, problem: `the worker failed: ${error.stack ?? error}` }));
    worker.on("exit", () => { clearInterval(watch); resolve({ findings, runs, grew }); });
  });
}

if (isMainThread && import.meta.main) {
  const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
  const seconds = Number(arg("seconds", "30"));
  const seed = Number(arg("seed", String(Date.now() % 2 ** 31)));
  const { targets } = await import("./targets.mjs");
  const names = arg("target", Object.keys(targets).join(",")).split(",");
  const per = seconds / names.length;
  console.log(`fuzz: seed ${seed}, ${seconds} s over ${names.join(", ")} (replay: --seed ${seed} --seconds ${seconds} --target ${names.join(",")})`);
  let failed = 0;
  for (const [i, name] of names.entries()) {
    const { findings, runs, grew } = await runTarget(name, seed + i, per);
    console.log(`fuzz: ${name}: ${runs} inputs, heap ${(grew / 1048576).toFixed(1)} MB after warm-up, ${findings.length} findings`);
    const seen = new Set();
    for (const f of findings) {
      if (seen.has(f.problem.split("\n")[0])) continue;
      seen.add(f.problem.split("\n")[0]);
      failed++;
      const dir = join(here, "crashes");
      mkdirSync(dir, { recursive: true });
      const file = join(dir, `${name}-${createHash("sha256").update(f.input).digest("hex").slice(0, 12)}.txt`);
      if (f.input) writeFileSync(file, f.input);
      console.log(`FINDING ${name}: ${f.problem.split("\n").slice(0, 4).join("\n  ")}\n  input (${f.input.length} characters)${f.input ? ` saved as tools/fuzz/crashes/${file.split("/").pop()}` : ""}: ${JSON.stringify(f.input.slice(0, 300))}`);
    }
  }
  process.exit(failed ? 1 : 0);
} else if (!isMainThread) {
  await work(workerData);
}
