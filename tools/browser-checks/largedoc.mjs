// Long documents: which blocks are marked to skip layout and paint while off screen. WebKit marks only long ones, because there
// looking after many short skippable blocks costs far more at each keystroke than it saves; the other engines mark every block.

export async function largeDocumentChecks({ engines, open, check }) {
  for (const [name, type] of engines) {
    const { browser, page, errors } = await open(type, {}, "", true);
    const marked = (html) => page.evaluate((h) => {
      const editor = window.__demo.editor;
      editor.setHtml(h);
      const blocks = [...document.querySelectorAll("#ed > p")];
      return { blocks: blocks.length, marked: blocks.filter((b) => b.style.contentVisibility === "auto").length, webkit: "GestureEvent" in window };
    }, html);
    const short = await marked(Array.from({ length: 300 }, (_, i) => `<p>short ${i}</p>`).join(""));
    check(`${name} short blocks of a long document: ${short.webkit ? "not marked in WebKit" : "marked"}`, short.blocks === 300 && short.marked === (short.webkit ? 0 : 300), short);
    const long = await marked(Array.from({ length: 300 }, (_, i) => `<p>${"long text ".repeat(30)}${i}</p>`).join(""));
    check(`${name} long blocks of a long document are marked`, long.blocks === 300 && long.marked === 300, long);
    const small = await marked(Array.from({ length: 20 }, (_, i) => `<p>${"long text ".repeat(30)}${i}</p>`).join(""));
    check(`${name} a short document is not marked`, small.blocks === 20 && small.marked === 0, small);
    check(`${name} no page errors (large documents)`, errors.length === 0, errors);
    await browser.close();
  }
}
