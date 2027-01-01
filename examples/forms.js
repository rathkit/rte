// A live example (see README.md in this folder): the editor as a field of a form, and what the form sends.

export const id = "forms";
export const title = "A form field that checks and sends itself";

/** What the reader can change, in the order to show it. The first value of each is the default. */
export const options = [
  { name: "state", label: "Field", values: [{ value: "on", label: "Can be edited" }, { value: "readonly", label: "Read-only" }, { value: "disabled", label: "Disabled" }] },
  { name: "send", label: "Send as", values: [{ value: "form", label: "Form data" }, { value: "json", label: "JSON" }] },
];

/** The document the editor starts with. Without JavaScript, this is the still picture. */
export const html = "<p>Empty this field and press <strong>Send</strong>.</p>";

/** One sentence to show under the editor. */
export const note = "In this demo nothing is sent: the page shows what your server would get.";

/** The markup the snippet needs on its page. */
export const markup = `<form id="post" novalidate>
  <rte-ui theme="auto" layout="undo redo | bold italic link">
    <rte-editor name="body" label="Notes" required></rte-editor>
  </rte-ui>
  <p id="body-error" role="alert" hidden>Write something before you send.</p>
  <button>Send</button>
</form>`;

/** The style sheets the snippet imports, and the mounted editor needs. */
export const styles = ["@rathkit/rte-ui/base.css", "@rathkit/rte-themes/auto.css"];

/** The code for the chosen values. An option left at its default is not written. */
export function snippet({ state = "on", send = "form" } = {}) {
  return [
    'import "@rathkit/rte-element/define";',
    'import "@rathkit/rte-ui/element/define";',
    ...styles.map((name) => `import "${name}";`),
    "",
    'const form = document.querySelector("#post");',
    "const field = form.elements.body;",
    "field.value = savedHtml;",
    ...(state === "readonly" ? ["field.readOnly = true; // still sent"] : []),
    ...(state === "disabled" ? ["field.disabled = true; // not sent, like any field"] : []),
    "",
    'form.addEventListener("submit", async (event) => {',
    "  event.preventDefault();",
    '  document.querySelector("#body-error").hidden = field.validity.valid;',
    "  if (!field.validity.valid) return field.focus();",
    send === "json" ? "  const body = JSON.stringify(Object.fromEntries(new FormData(form)));" : "  const body = new FormData(form);",
    ...(send === "json" ? ['  const headers = { "content-type": "application/json" };'] : []),
    `  await fetch("/api/posts", { method: "POST", ${send === "json" ? "headers, " : ""}body });`,
    "});",
    "",
  ].join("\n");
}

/**
 * Builds the form the snippet describes inside `element`, and returns what takes it away. The editor is loaded here, not with this file.
 * `html` starts it with another document (what the reader has typed so far), and `scheme` is the page's own light or dark choice.
 * Instead of sending, it shows what would be sent: nothing leaves the page.
 */
export async function mount(element, { state = "on", send = "form" } = {}, { html: start = html, scheme } = {}) {
  await Promise.all([import("@rathkit/rte-element/define"), import("@rathkit/rte-ui/element/define")]);
  const make = (name, attributes = {}, ...children) => {
    const made = document.createElement(name);
    for (const [key, value] of Object.entries(attributes)) made.setAttribute(key, value);
    made.append(...children);
    return made;
  };
  const field = make("rte-editor", { name: "body", label: "Notes", required: "" });
  const ui = make("rte-ui", { theme: "auto", layout: "undo redo | bold italic link", ...(scheme ? { scheme } : {}) }, field);
  const message = make("p", { role: "alert", hidden: "" }, "Write something before you send.");
  const sent = make("pre", { "data-demo": "" });
  const form = make("form", { novalidate: "" }, ui, message, make("button", {}, "Send"), sent);
  const show = (words) => {
    const body = Object.fromEntries(new FormData(form));
    const text = send === "json" ? JSON.stringify(body) : Object.entries(body).map(([name, value]) => `${name}: ${value}`).join("\n");
    sent.textContent = `${words}\n${text || "(no fields)"}`;
  };
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    message.hidden = field.validity.valid;
    if (!field.validity.valid) return field.focus();
    show("Sent:");
  });
  field.value = start;
  field.readOnly = state === "readonly";
  field.disabled = state === "disabled";
  element.replaceChildren(form);
  await field.whenReady();
  show("Send will post:");
  field.addEventListener("input", () => show("Send will post:"));
  return {
    getHtml: () => field.value,
    setScheme: (next) => (next ? ui.setAttribute("scheme", next) : ui.removeAttribute("scheme")),
    destroy: () => element.replaceChildren(),
  };
}
