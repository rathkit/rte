// The playground: the options on the left build the editor on the right, and the configuration lives in the link (the part after #c=), so
// it is shared by copying the address. A classic script: it needs the editor's script (standalone.js) before it and nothing else.
(function () {
  "use strict";
  var DEFAULTS = { content: "<p>Start here</p>", label: "Body", theme: "light", density: "", readonly: false, disabled: false, required: false, sticky: false, overflow: false, selectionToolbar: false, contextMenu: false, status: true, hidden: [] };
  var BOOLEANS = ["readonly", "disabled", "required", "sticky", "overflow", "selectionToolbar", "contextMenu", "status"];
  var TEXTS = ["content", "label", "theme", "density"];

  /** The configuration written as the text after #c=: JSON, as base64 with URL-safe characters. */
  function encode(config) {
    var changed = {};
    Object.keys(DEFAULTS).forEach(function (key) { if (JSON.stringify(config[key]) !== JSON.stringify(DEFAULTS[key])) changed[key] = config[key]; });
    var bytes = new TextEncoder().encode(JSON.stringify(changed));
    var binary = "";
    bytes.forEach(function (b) { binary += String.fromCharCode(b); });
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  /** The configuration in a link's text. Anything that does not read is ignored, and every value is checked: a link is not to be trusted. */
  function decode(text) {
    var config = JSON.parse(JSON.stringify(DEFAULTS));
    try {
      var binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
      var bytes = new Uint8Array(binary.length);
      for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      var got = JSON.parse(new TextDecoder().decode(bytes));
      BOOLEANS.forEach(function (key) { if (typeof got[key] === "boolean") config[key] = got[key]; });
      TEXTS.forEach(function (key) { if (typeof got[key] === "string") config[key] = got[key].slice(0, 20000); });
      if (["light", "dark", "auto", "high-contrast"].indexOf(config.theme) < 0) config.theme = DEFAULTS.theme;
      if (["", "compact", "comfortable"].indexOf(config.density) < 0) config.density = DEFAULTS.density;
      if (Array.isArray(got.hidden)) config.hidden = got.hidden.filter(function (id) { return typeof id === "string" && /^[a-z0-9-]{1,40}$/.test(id); }).slice(0, 200);
    } catch (e) { /* a link that does not read gives the defaults */ }
    return config;
  }

  var $ = function (selector) { return document.querySelector(selector); };
  var fromHash = /^#c=([\w-]*)$/.exec(location.hash);
  var config = fromHash ? decode(fromHash[1]) : decode("");
  var items = [];

  /** The layout string for the items that are not hidden: the groups the editor gives, separated by |. */
  function layout() {
    var groups = [];
    var seen = {};
    items.forEach(function (item) {
      if (config.hidden.indexOf(item.id) >= 0) return;
      if (!(item.group in seen)) { seen[item.group] = []; groups.push(seen[item.group]); }
      seen[item.group].push(item.id);
    });
    return groups.map(function (g) { return g.join(" "); }).join(" | ");
  }

  function build() {
    var stage = $("#stage");
    stage.textContent = "";
    var ui = document.createElement("rte-ui");
    ui.setAttribute("theme", config.theme);
    if (config.density) ui.setAttribute("density", config.density);
    if (config.sticky) ui.setAttribute("sticky", "");
    if (config.overflow) ui.setAttribute("overflow", "");
    if (config.selectionToolbar) ui.setAttribute("selection-toolbar", "");
    if (config.contextMenu) ui.setAttribute("context-menu", "");
    if (!config.status) ui.setAttribute("status", "false");
    if (items.length) ui.setAttribute("layout", layout());
    var editor = document.createElement("rte-editor");
    editor.setAttribute("name", "body");
    editor.setAttribute("label", config.label || "Body");
    ["readonly", "disabled", "required"].forEach(function (name) { if (config[name]) editor.setAttribute(name, ""); });
    // The content is the author's own HTML, set through the editor's value so it goes through the editor's content policy.
    editor.setAttribute("value", config.content);
    ui.append(editor);
    stage.append(ui);
    var output = $("#html");
    output.textContent = editor.value || config.content;
    editor.addEventListener("rte-change", function (event) { output.textContent = event.detail.html; });
    if (!items.length) {
      editor.whenReady().then(function (ed) {
        items = ed.ui.items("toolbar.main").map(function (i) { return { id: i.id, group: i.group || "" }; });
        drawItems();
        if (config.hidden.length) build();
      });
    }
    window.__playgroundReady = true;
  }

  function drawItems() {
    var box = $("#items");
    box.querySelectorAll(".group").forEach(function (n) { n.remove(); });
    $("#items-note").hidden = true;
    var groups = {};
    items.forEach(function (item) { (groups[item.group] = groups[item.group] || []).push(item); });
    Object.keys(groups).forEach(function (name) {
      var div = document.createElement("div");
      div.className = "group";
      var title = document.createElement("strong");
      title.textContent = name || "other";
      div.append(title);
      groups[name].forEach(function (item) {
        var label = document.createElement("label");
        var box2 = document.createElement("input");
        box2.type = "checkbox";
        box2.dataset.item = item.id;
        box2.checked = config.hidden.indexOf(item.id) < 0;
        label.append(box2, " " + item.id);
        div.append(label);
      });
      box.append(div);
    });
  }

  function readControls() {
    document.querySelectorAll("[data-opt]").forEach(function (el) {
      var key = el.dataset.opt;
      config[key] = el.type === "checkbox" ? el.checked : el.value;
    });
    config.hidden = Array.prototype.map.call(document.querySelectorAll("[data-item]"), function (el) { return el.checked ? null : el.dataset.item; }).filter(Boolean);
  }

  function writeControls() {
    document.querySelectorAll("[data-opt]").forEach(function (el) {
      var key = el.dataset.opt;
      if (el.type === "checkbox") el.checked = !!config[key]; else el.value = config[key];
    });
  }

  function link() {
    var text = encode(config);
    return location.href.split("#")[0] + (text ? "#c=" + text : "");
  }

  writeControls();
  $("#options").addEventListener("input", function () { readControls(); build(); });
  $("#share").addEventListener("click", function () {
    readControls();
    var url = link();
    history.replaceState(null, "", url);
    $("#link").value = url;
    $("#share-note").textContent = "The address now holds this configuration.";
  });
  build();
}());
