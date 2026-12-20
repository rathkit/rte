// The report over a corpus of stored HTML that looks like what old content really is: written by hand, by old editors, by scripts, and by
// people who meant harm. Each file in corpus/ is read with every profile.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { addressKind, compareProfiles, inspectHtml, inventory, type HtmlReport } from "./report.ts";

const dir = new URL("./corpus/", import.meta.url);
const corpus = new Map(readdirSync(dir).map((name) => [name, readFileSync(new URL(name, dir), "utf8")]));
const get = (name: string): string => corpus.get(name) ?? assert.fail(`${name} is not in the corpus`);
const total = (r: HtmlReport): number => [r.elements, r.attributes, r.styles, r.links, r.images].reduce((sum, t) => sum + Object.values(t).reduce((a, b) => a + b, 0), r.lostWordCount);

test("the corpus has the files these tests read", () => {
  assert.deepEqual([...corpus.keys()].sort(), ["clean-fragment.html", "hostile.html", "images-and-links.html", "inline-styles.html", "legacy-markup.html"]);
});

test("content already written the editor's way loses nothing and is not changed", () => {
  for (const profile of ["strict", "standard", "loose"] as const) {
    const report = compareProfiles(get("clean-fragment.html"))[profile];
    assert.equal(report.lossless, true, profile);
    assert.equal(report.changed, false, profile);
    assert.equal(report.error, undefined);
  }
});

test("reading the output again changes nothing, in every profile", () => {
  for (const [name, html] of corpus) {
    for (const [profile, report] of Object.entries(compareProfiles(html))) {
      const again = inspectHtml(report.output, { content: { profile: profile as "strict" } });
      assert.equal(again.changed, false, `${name} ${profile}`);
      assert.equal(again.lossless, true, `${name} ${profile}`);
    }
  }
});

test("a stricter profile never takes out less than a looser one", () => {
  for (const [name, html] of corpus) {
    const { strict, standard, loose } = compareProfiles(html);
    assert.ok(total(strict) >= total(standard), `${name}: strict ${total(strict)} < standard ${total(standard)}`);
    assert.ok(total(standard) >= total(loose), `${name}: standard ${total(standard)} < loose ${total(loose)}`);
  }
});

test("legacy markup keeps its text, loses the elements and attributes the editor has no place for, and keeps alignment where the profile allows", () => {
  const { strict, standard } = compareProfiles(get("legacy-markup.html"));
  assert.equal(standard.lostWordCount, 0);
  assert.equal(standard.elements.font, 1);
  assert.equal(standard.elements.center, 1);
  assert.equal(standard.attributes["table[border]"], 1);
  assert.equal(standard.styles["text-align"], undefined, "alignment is kept in the standard profile");
  assert.equal(strict.styles["text-align"], 5, "the strict profile keeps meaning only: no alignment");
  assert.equal(strict.styles.color, 1);
  assert.match(standard.output, /<strong>finance<\/strong>/);
  assert.match(standard.output, /<h2 style="text-align: center;">/);
  assert.doesNotMatch(standard.output, /<font|<center|bgcolor|cellpadding/);
});

test("styles: what the profile allows stays, positioning and page-breaking properties go, and bold or italic written as style stay as marks", () => {
  const { strict, standard } = compareProfiles(get("inline-styles.html"));
  for (const property of ["position", "top", "left", "z-index", "width", "background-image", "behavior"]) assert.equal(standard.styles[property], 1, property);
  assert.equal(standard.styles["text-align"], undefined);
  assert.equal(standard.styles["margin-left"], undefined);
  assert.equal(standard.styles["font-weight"], undefined, "bold written as a style is still bold");
  assert.equal(strict.styles["text-align"], 1);
  assert.match(standard.output, /<strong>/);
  assert.doesNotMatch(standard.output, /position|behavior|z-index/);
  assert.equal(standard.lostWordCount, 0);
});

test("hostile markup: nothing that runs or loads is written, and the words lost with it are reported", () => {
  const report = inspectHtml(get("hostile.html"));
  assert.doesNotMatch(report.output, /<script|<iframe|<object|<form|<style|<input|onclick|onerror|onload|javascript:|xlink|alert/i);
  assert.equal(report.links.javascript, 2, "a script address is found even with an entity and a space in it");
  assert.equal(report.links.data, 1);
  assert.equal(report.images.data, 1);
  assert.ok(report.lostWords.includes("Fallback"), "the text inside a frame is lost");
  assert.ok(report.lostWords.includes("Send"), "so is the label of a form control");
  assert.ok(!report.lostWords.some((w) => w.includes("alert")), "the text of a script is not text");
  assert.equal(report.lossless, false);
});

test("addresses: what each profile accepts", () => {
  const strict = compareProfiles(get("images-and-links.html")).strict;
  const standard = compareProfiles(get("images-and-links.html")).standard;
  const loose = compareProfiles(get("images-and-links.html")).loose;
  assert.deepEqual(strict.links, { tel: 1, sms: 1, ftp: 1 });
  assert.deepEqual(standard.links, { sms: 1, ftp: 1 });
  assert.deepEqual(loose.links, {});
  assert.deepEqual(strict.images, { data: 1 }, "the strict profile has no data: images");
  assert.deepEqual(standard.images, {});
  assert.equal(loose.lossless, true);
});

test("markup over the profile's length is an error, not an empty success", () => {
  const long = `<p>${"word ".repeat(250_000)}</p>`;
  const strict = inspectHtml(long, { content: { profile: "strict" } });
  assert.match(strict.error ?? "", /not read/);
  assert.equal(strict.output, "<p></p>");
  assert.equal(strict.lossless, false);
  assert.equal(inspectHtml(long, { content: { profile: "standard" } }).error, undefined);
});

test("an address kind is its scheme, whatever is hidden in it", () => {
  assert.equal(addressKind("https://example.com"), "https");
  assert.equal(addressKind(" JavaScript:alert(1)"), "javascript");
  assert.equal(addressKind("java\tscript:alert(1)"), "javascript");
  assert.equal(addressKind("#top"), "fragment");
  assert.equal(addressKind("/media/a.png"), "relative");
  assert.equal(addressKind("page.html?a=b:c"), "relative");
  assert.equal(addressKind(""), "empty");
});

test("words: a tag inside a word does not split it, a block does", () => {
  assert.deepEqual(inventory("<p>a<b>b</b>c</p>").words, ["abc"]);
  assert.deepEqual(inventory("<p>a</p><p>b</p>").words, ["a", "b"]);
  assert.deepEqual(inventory("<p>a<br>b</p>").words, ["a", "b"]);
  assert.deepEqual(inventory("<p>x</p><script>y z</script><style>w</style>").words, ["x"]);
});
