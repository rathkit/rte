// Long documents: which blocks the browser may skip while they are off screen.

export async function longDocumentChecks({ engines, open, check }) {
  for (const [name, type] of engines) {
    const { browser, page, errors } = await open(type);
    const skipped = await page.evaluate(async () => {
      const { createEditor } = await import("/dist/standard/index.js");
      const short = "<p>A short paragraph.</p>";
      const long = `<p>${"A paragraph of several lines. ".repeat(12)}</p>`;
      const rows = "<tr><td>one cell of a table</td></tr>".repeat(20);
      const make = (html) => {
        const element = document.body.appendChild(document.createElement("div"));
        element.setAttribute("aria-label", "Long");
        return { element, editor: createEditor({ element, html }) };
      };
      const marked = (el) => el.style.contentVisibility === "auto";
      const few = make(long.repeat(3));
      const many = make(`${short.repeat(250)}${long}<table><tbody>${rows}</tbody></table>`);
      const blocks = [...many.element.children];
      const result = { few: [...few.element.children].some(marked), short: blocks.slice(0, 250).some(marked), long: marked(blocks[250]), table: marked(blocks[251]) };
      // A paragraph that is typed past the line becomes one the browser may skip.
      const at = { path: [0], offset: 0 };
      many.editor.setSelection({ anchor: at, focus: at });
      many.editor.commands.run("text.insert", { text: "more words ".repeat(30) });
      result.grown = marked(many.element.children[0]);
      few.editor.destroy();
      many.editor.destroy();
      return result;
    });
    check(`${name} a short document skips nothing`, skipped.few === false, skipped);
    check(`${name} in a long document, short blocks are always drawn: skipping them costs more at each keystroke than it saves`, skipped.short === false, skipped);
    check(`${name} long paragraphs and tables are skipped while off screen`, skipped.long && skipped.table, skipped);
    check(`${name} a paragraph that grows long is skipped from then on`, skipped.grown, skipped);
    check(`${name} no page errors (long documents)`, errors.length === 0, errors);
    await browser.close();
  }
}
