// What the page shows after undo and redo: elements are kept between drawings, so an old version of a block must not get an element
// that has since been changed.

export async function redrawChecks({ engines, open, check }) {
  const table = "<table><tbody><tr><td>one</td><td>two</td></tr><tr><td>three</td><td>four</td></tr></tbody></table>";
  const cases = [
    ["a table cell", table],
    ["a table in a quote", `<blockquote>${table}<p>after</p></blockquote>`],
    ["a table in a table cell", `<table><tbody><tr><td>${table}</td><td>side</td></tr></tbody></table>`],
    ["a table in a section", `<details open><summary>sum</summary>${table}</details>`],
    ["a table in a list item", `<ul><li>item${table}</li></ul>`],
  ];
  for (const [name, type] of engines) {
    const { browser, page, errors } = await open(type);
    for (const [what, html] of cases) {
      const wrong = await page.evaluate(async (html) => {
        const { createEditor } = await import("/dist/standard/index.js");
        const { renderDoc } = await import("/dist/dom/render.js");
        const element = document.body.appendChild(document.createElement("div"));
        element.setAttribute("aria-label", "Redraw");
        const editor = createEditor({ element, html });
        // The words the page shows, cell by cell and line by line, against those of the document.
        const words = (root) => [...root.querySelectorAll("td, th, p, li, summary")].map((n) => n.textContent.replace(/ /g, " ").trim()).join("|");
        const probe = () => {
          const fresh = document.createElement("div");
          renderDoc(editor.doc, fresh);
          const wanted = words(fresh);
          return words(element) === wanted ? undefined : { shows: words(element), wanted };
        };
        const wrong = [];
        const note = (step) => { const bad = probe(); if (bad) wrong.push({ step, ...bad }); };
        // Type in each place that holds "one", "two", "three" in turn, then walk back and forth through history.
        const places = [];
        const walk = (blocks, path) => blocks.forEach((b, i) => {
          if (b.type === "table") b.rows.forEach((row, r) => row.forEach((cell, c) => walk(cell.blocks, [...path, i, r, c])));
          else if (b.type === "quote") walk(b.blocks, [...path, i]);
          else if (b.type === "ul") b.items.forEach((item, n) => walk(item.children, [...path, i, n]));
          else if (b.type === "p") places.push([...path, i]);
        });
        walk(editor.doc.blocks, []);
        let edits = 0;
        for (const path of places.slice(0, 3)) {
          editor.focus();
          editor.setSelection({ anchor: { path, offset: 0 }, focus: { path, offset: 0 } });
          editor.commands.run("text.insert", { text: `x${edits++} ` });
          note(`edit ${edits}`);
        }
        for (const name of ["undo", "undo", "undo", "redo", "redo", "undo", "redo", "redo"]) {
          editor.commands.run(`history.${name}`);
          note(name);
        }
        editor.destroy();
        element.remove();
        return { edits, wrong: wrong.slice(0, 2) };
      }, html);
      check(`${name} undo and redo in ${what} show the document`, wrong.edits > 0 && wrong.wrong.length === 0, wrong);
    }
    check(`${name} no page errors (redraw)`, errors.length === 0, errors);
    await browser.close();
  }
}
