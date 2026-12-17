// Loading a document (setHtml, then the browser's layout of it) takes time that grows in step with the document: at 1,000, 5,000,
// 10,000 and 20,000 blocks, each step up may cost no more than 3 times as much for every doubling of the size (twice is linear, four
// times is quadratic; a step of 5 times in size may cost 3 to the power log2(5) = 12.8 times). The best of 3 loads is taken at each size.
// Documents made of paragraphs, and of paragraphs that each hold a footnote reference (which was quadratic). setHtml stays synchronous:
// it is one long task, linear in the size, and docs/MEASUREMENTS.md says how long it is. The editor's own part (setHtml) is held to the rule
// in every engine; with the browser's layout of it added, in every engine but one case: WebKit lays out a list of thousands of notes in
// more than linear time (its own layout, 3 seconds at 20,000 notes; the editor's part is linear there too), which the check prints, not fails.

const SIZES = [1000, 5000, 10000, 20000];
const RUNS = 3;
const LIMIT = 3;
// A step that adds this few milliseconds is noise, whatever its ratio.
const NOISE_MS = 15;

const shapes = {
  paragraphs: (n) => Array.from({ length: n }, (_, i) => `<p>Paragraph ${i} has <strong>bold words</strong>, some <em>emphasis</em> and a <a href="https://example.com/${i}">link</a>.</p>`).join(""),
  footnotes: (n) => Array.from({ length: n }, (_, i) => `<p>Paragraph ${i} with a note<sup data-note="n${i + 1}"></sup>.</p>`).join(""),
};

export async function loadLinearityChecks({ engines, open, check }) {
  for (const [name, type] of engines) {
    const { browser, page, errors } = await open(type, {}, "", true);
    const load = (html) => page.evaluate((h) => {
      const editor = window.__demo.editor;
      const start = performance.now();
      editor.setHtml(h);
      const set = performance.now() - start;
      document.getElementById("ed").getBoundingClientRect();
      return { set, all: performance.now() - start };
    }, html);
    for (const [shape, make] of Object.entries(shapes)) {
      // The best time of each size, for the editor's part (set) and with layout (all); a step that fails is measured again, and each size keeps its best time.
      const best = Object.fromEntries(["set", "all"].map((k) => [k, SIZES.map(() => Infinity)]));
      const measure = async (i) => {
        const html = make(SIZES[i]);
        for (let r = 0; r < RUNS; r++) {
          const t = await load(html);
          for (const k of ["set", "all"]) best[k][i] = Math.min(best[k][i], t[k]);
        }
      };
      for (let i = 0; i < SIZES.length; i++) await measure(i);
      const slow = (times) => SIZES.flatMap((size, i) => (i > 0 && times[i] - times[i - 1] >= NOISE_MS && times[i] >= LIMIT ** Math.log2(size / SIZES[i - 1]) * times[i - 1] ? [i] : []));
      for (const k of ["set", "all"]) {
        for (let again = 0; again < 2 && slow(best[k]).length > 0; again++) for (const i of new Set(slow(best[k]).flatMap((j) => [j - 1, j]))) await measure(i);
      }
      const report = (k) => SIZES.map((size, i) => `${size}: ${best[k][i].toFixed(0)} ms`).join(", ");
      console.log(`load ${name} ${shape}: setHtml ${report("set")}; with layout ${report("all")}`);
      check(`${name} load: setHtml of ${shape} grows in step with the size`, slow(best.set).length === 0, report("set"));
      if (name === "webkit" && shape === "footnotes") console.log("note: webkit lays out a list of thousands of notes in more than linear time; only the editor's part is held to the rule there");
      else check(`${name} load: setHtml and layout of ${shape} grow in step with the size`, slow(best.all).length === 0, report("all"));
    }
    check(`${name} no page errors (load linearity)`, errors.length === 0, errors);
    await browser.close();
  }
}
