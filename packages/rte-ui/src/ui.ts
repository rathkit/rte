// The styled interface: a toolbar and dialogs, built from the editor's interface items on the headless layer. Every element carries a
// stable data-rte-part so themes and utility classes can address it; the look comes from tokens (see @rathkit/rte-themes).
import type { Field, FieldChoice, UiItem } from "@rathkit/rte-core";
import { createAnnouncer, createFormDialog, createMenu, createToolbar, createTooltip, type FormDialog, type Menu } from "@rathkit/rte-headless";
import type { FindInfo } from "@rathkit/rte-core/find";
import type { FindBar } from "./findbar.ts";
import { createFloating, type Floating } from "./floating.ts";
import { setIcon } from "./icon.ts";
import { createShortcuts } from "./shortcuts.ts";
import { createSourceView } from "./source.ts";
import { createUploadList, type UploadList } from "./uploads.ts";
import { enhanceImageDialog, type ImageDialogHooks } from "./image-dialog.ts";
import { keyOf, text, UI_ITEMS } from "./messages.ts";
import type { MessageKey, PartName, StyleProvider, Ui, UiEditor, UiOptions } from "./types.ts";

let counter = 0;

const sameEntries = (a: object | undefined, b: object | undefined): boolean => {
  const x = Object.entries(a ?? {});
  const y = Object.entries(b ?? {});
  return x.length === y.length && x.every(([k, v], i) => y[i]?.[0] === k && Object.is(y[i]?.[1], v));
};

export function createUi(editor: UiEditor, options: UiOptions): Ui {
  const { root } = options;
  const slot = options.slot ?? "toolbar.main";
  let style: StyleProvider = {};
  const appliedTokens = new Set<string>();
  const appliedClasses = new Map<PartName, string[]>();
  const parts = new Map<PartName, Set<HTMLElement>>();

  /** Marks an element as a part: the attribute that selectors use, and any classes the style asks for. */
  const part = <E extends HTMLElement>(el: E, name: PartName): E => {
    el.setAttribute("data-rte-part", name);
    let set = parts.get(name);
    if (!set) parts.set(name, (set = new Set()));
    set.add(el);
    for (const cls of style.classes?.[name]?.split(/\s+/).filter(Boolean) ?? []) el.classList.add(cls);
    return el;
  };
  const message = (key: MessageKey, fallback = "", values: Record<string, string | number> = {}): string => text(style.messages, key, fallback, values, style.locale);
  /** The interface's language and direction, on an element of the interface. The writing area keeps the page's: its text is the author's. */
  const speak = (el: Element): void => {
    if (style.locale) el.setAttribute("lang", style.locale);
    else el.removeAttribute("lang");
    if (style.dir) el.setAttribute("dir", style.dir);
    else el.removeAttribute("dir");
  };
  const speakAll = (): void => { for (const el of root.children) if (el !== contentEl) speak(el); };

  // ---- structure -----------------------------------------------------------------------------------------
  root.classList.add("rte-root");
  part(root, "root");
  const toolbarEl = part(document.createElement("div"), "toolbar");
  const contentEl = part(document.createElement("div"), "content");
  const statusEl = part(document.createElement("div"), "status");
  root.append(toolbarEl, contentEl);
  contentEl.appendChild(editor.element);
  // The count under the writing area: worked out at most a few times a second, so a long document is not recounted on every key.
  let statusTimer: ReturnType<typeof setTimeout> | undefined;
  const showStatus = (): void => {
    statusTimer = undefined;
    const counts = editor.counts?.();
    if (!counts) return;
    const words = counts.document.words;
    const characters = counts.document.characters;
    statusEl.textContent = counts.selection.words > 0
      ? message("status.selection", "", { selected: counts.selection.words, total: words, count: words })
      : `${message("status.words", "", { count: words })} · ${message("status.characters", "", { count: characters })}`;
  };
  // Find and replace, when the editor has it: a bar between the toolbar and the writing area. Its code loads the first time a search
  // is opened (the key, the button), so an editor that is never searched never fetches it. The bar is drawn as soon as it arrives and
  // takes the focus then, as if it had been there all along.
  let findBar: FindBar | undefined;
  let findLoading = false;
  let destroyed = false;
  const loadFindBar = (): void => {
    if (findBar || findLoading || destroyed || !(editor.commands.state("find.set").value as FindInfo | undefined)?.open) return;
    findLoading = true;
    import("./findbar.ts").then(({ createFindBar }) => {
      // The interface may have been taken apart while the part was on its way: nothing is attached then.
      if (destroyed) return;
      findBar = createFindBar({
        editor, part: (el, name) => part(el, name as PartName), message: (key, fallback, values) => message(key as MessageKey, fallback, values), icon: (name) => iconFor(name), announce: (m) => announcer.announce(m),
        mount: (el) => root.insertBefore(el, uploadList?.element ?? contentEl),
      });
    }, () => undefined).finally(() => { findLoading = false; });
  };
  const stopFindWatch = editor.commands.list().some((c) => c.name === "find.set") ? editor.commands.subscribe("find.set", loadFindBar) : undefined;
  loadFindBar();
  // Image uploads in progress, when the editor can upload: a list between the toolbar and the writing area, empty until a file is sent.
  const uploadList: UploadList | undefined = editor.commands.list().some((c) => c.name === "image.upload")
    ? createUploadList({ editor, part: (el, name) => part(el, name as PartName), message: (key, fallback, values) => message(key as MessageKey, fallback, values), announce: (m) => announcer.announce(m) })
    : undefined;
  if (uploadList) root.insertBefore(uploadList.element, contentEl);
  const stopStatus = editor.counts && options.status !== false ? editor.subscribe(() => { statusTimer ??= setTimeout(showStatus, 150); }) : undefined;
  if (stopStatus) root.appendChild(statusEl);
  const announcer = createAnnouncer(root);
  // One tooltip for the whole toolbar, put under the control it is for and kept inside the editor's width.
  const tipEl = part(document.createElement("div"), "tooltip");
  root.appendChild(tipEl);
  const tooltip = createTooltip({
    container: root, popup: tipEl,
    onShow: (target, popup) => {
      const box = root.getBoundingClientRect();
      const at = target.getBoundingClientRect();
      // Lined up with the control's start: its left edge, or its right edge in a right-to-left interface.
      // Measured from inside the root's border, where an absolutely placed element starts.
      const left0 = box.left + root.clientLeft;
      const x = getComputedStyle(popup).direction === "rtl" ? at.right - left0 - popup.offsetWidth : at.left - left0;
      popup.style.top = `${Math.round(at.bottom - box.top + 6)}px`;
      popup.style.left = `${Math.round(Math.max(0, Math.min(x, box.width - popup.offsetWidth)))}px`;
    },
  });
  // The HTML source view, when the editor can give its HTML: a button for it joins the toolbar.
  const removeSourceItem = editor.getHtml ? editor.ui.add(slot, { kind: "panel", id: "source", name: "source", label: UI_ITEMS.source, icon: "source", group: "tools", order: 1 }) : undefined;
  const removeShortcutsItem = editor.ui.add(slot, { kind: "panel", id: "shortcuts", name: "shortcuts", label: UI_ITEMS.shortcuts, icon: "keyboard", group: "tools", order: 2 });
  const removeFullscreenItem = options.fullscreen ? editor.ui.add(slot, { kind: "panel", id: "fullscreen", name: "fullscreen", label: UI_ITEMS.fullscreen, icon: "fullscreen", group: "tools", order: 3 }) : undefined;
  // Full screen: the root is fixed over the window and the page behind it does not scroll.
  let filling = false;
  let overflowBefore = "";
  const pressed = (): void => { toolbarEl.querySelector('[data-rte-item="fullscreen"]')?.setAttribute("aria-pressed", String(filling)); };
  const setFullscreen = (on: boolean): void => {
    if (on === filling) return;
    filling = on;
    const page = root.ownerDocument.documentElement;
    if (on) { overflowBefore = page.style.overflow; page.style.overflow = "hidden"; }
    else page.style.overflow = overflowBefore;
    root.toggleAttribute("data-rte-fullscreen", on);
    pressed();
  };
  // Whatever closes a menu, a tip or the find bar with Escape takes the key for itself first.
  const onEscape = (e: KeyboardEvent): void => { if (e.key === "Escape" && filling && !e.defaultPrevented) { e.preventDefault(); setFullscreen(false); } };
  root.addEventListener("keydown", onEscape);
  // Named in draw(), once the style (and so the language) is known.
  const config = options.toolbar ?? {};
  const toolbar = createToolbar(editor, { slot, ...(config.layout !== undefined ? { layout: config.layout } : {}), ...(config.visible ? { visible: config.visible } : {}) });
  if (config.sticky) toolbarEl.setAttribute("data-rte-sticky", "");
  const shortcuts = createShortcuts({ editor, root, part: (el, name) => part(el, name as PartName), message: (key, fallback) => message(key as MessageKey, fallback) });
  const sourceView = editor.getHtml ? createSourceView({ editor, content: contentEl, toolbar: toolbarEl, part: (el, name) => part(el, name as PartName), message: (key) => message(key as MessageKey), announce: (m) => announcer.announce(m) }) : undefined;

  // ---- look: theme attributes, tokens, classes, icons, words --------------------------------------------------
  const iconSpans = new Map<HTMLElement, string>();
  // `words`: each field's label and choice, with its key and its English words, so a change of language reaches an open dialog too.
  // `opened`: the values the dialog was filled with this time, to tell a refusal from a submit that changed nothing.
  const dialogs = new Map<string, { dialog: FormDialog; element: HTMLDialogElement; form: HTMLFormElement; title: HTMLElement; ok: HTMLElement; cancel: HTMLElement; from: { opener: HTMLElement }; words: [HTMLElement, MessageKey, string][]; opened: (values: unknown) => void; image?: ImageDialogHooks }>();

  function applyStyle(given: StyleProvider): void {
    const previous = style;
    const base = options.defaults;
    // What the caller gave, over the defaults it was built with.
    const next: StyleProvider = base
      ? { ...given, icons: { ...base.icons, ...given.icons }, messages: { ...base.messages, ...given.messages } }
      : given;
    style = next;
    const set = (name: string, value: string | undefined): void => (value === undefined ? root.removeAttribute(name) : root.setAttribute(name, value));
    set("data-rte-theme", next.theme);
    set("data-rte-scheme", next.scheme);
    set("data-rte-density", next.density);
    // Tokens: set the ones asked for, and let go of the ones that were asked for before and are not any more.
    for (const name of [...appliedTokens]) if (!(next.tokens && name in next.tokens)) { root.style.removeProperty(name); appliedTokens.delete(name); }
    for (const [name, value] of Object.entries(next.tokens ?? {})) { root.style.setProperty(name, value as string); appliedTokens.add(name); }
    // Classes: take away what was added, add what is asked for.
    for (const [name, classes] of appliedClasses) for (const el of parts.get(name) ?? []) el.classList.remove(...classes);
    appliedClasses.clear();
    for (const [name, value] of Object.entries(next.classes ?? {}) as [PartName, string][]) {
      const classes = value.split(/\s+/).filter(Boolean);
      appliedClasses.set(name, classes);
      for (const el of parts.get(name) ?? []) el.classList.add(...classes);
    }
    speakAll();
    // A different language changes words, plural forms and the way numbers are written, so everything with words is written again.
    const language = previous.locale !== next.locale || previous.dir !== next.dir;
    if (language || !sameEntries(previous.icons, next.icons) || !sameEntries(previous.messages, next.messages) || previous.parts !== next.parts) {
      draw(); findBar?.refresh(); uploadList?.refresh(); shortcuts.refresh(); sourceView?.refresh(); floating?.refresh();
      if (statusEl.isConnected) showStatus();
    }
    syncDialogs();
  }

  function iconFor(name: string | undefined): string | (() => Node) | undefined {
    return name === undefined ? undefined : style.icons?.[name];
  }

  // ---- the toolbar ---------------------------------------------------------------------------------------------
  let unbind: (() => void) | undefined;
  let floating: Floating | undefined;

  function labelOf(item: UiItem): string {
    return message(keyOf.item(item.id), toolbar.state(item.id)?.label ?? item.id);
  }

  function control(item: UiItem): HTMLElement | undefined {
    if (item.kind === "separator") return part(document.createElement("span"), "separator");
    if (item.kind === "panel" && item.name !== "source" && item.name !== "shortcuts" && item.name !== "fullscreen") return undefined;
    const state = toolbar.state(item.id);
    if (!state) return undefined;
    if (item.kind === "select") {
      const select = part(document.createElement("select"), "select");
      select.setAttribute("data-rte-item", item.id);
      for (const o of item.options) {
        const option = document.createElement("option");
        option.value = String(o.value);
        option.textContent = message(keyOf.option(item.id, o.value), o.label);
        select.appendChild(option);
      }
      return select;
    }
    if (item.kind === "menu") return menuControl(item, state);
    const customize = style.parts?.button;
    if (customize) {
      const el = customize({ item, state, run: (value) => toolbar.activate(item.id, value) });
      el.setAttribute("data-rte-part", "button");
      el.setAttribute("data-rte-item", item.id);
      (parts.get("button") ?? parts.set("button", new Set()).get("button"))?.add(el);
      return el;
    }
    const button = part(document.createElement("button"), "button");
    button.type = "button";
    button.setAttribute("data-rte-item", item.id);
    const icon = part(document.createElement("span"), "icon");
    icon.setAttribute("aria-hidden", "true");
    if (setIcon(icon, iconFor(state.icon))) {
      iconSpans.set(icon, state.icon ?? "");
      button.appendChild(icon);
    } else {
      // No icon for this name: show the words instead, so the control still means something.
      const label = part(document.createElement("span"), "label");
      label.textContent = labelOf(item);
      button.appendChild(label);
    }
    return button;
  }

  // ---- menus ---------------------------------------------------------------------------------------------------
  const menus: Menu[] = [];
  const menuItems = new Map<string, UiItem>();

  /** A button that opens a list of commands. The headless menu does the keys, the focus and the ARIA; this does the elements. */
  function menuControl(item: Extract<UiItem, { kind: "menu" }>, state: NonNullable<ReturnType<typeof toolbar.state>>): HTMLElement {
    const host = part(document.createElement("span"), "menu-host");
    const trigger = part(document.createElement("button"), "button");
    trigger.type = "button";
    trigger.setAttribute("data-rte-item", item.id);
    const icon = part(document.createElement("span"), "icon");
    icon.setAttribute("aria-hidden", "true");
    if (setIcon(icon, iconFor(state.icon))) {
      iconSpans.set(icon, state.icon ?? "");
      trigger.appendChild(icon);
    } else {
      const label = part(document.createElement("span"), "label");
      label.textContent = labelOf(item);
      trigger.appendChild(label);
    }
    const caret = part(document.createElement("span"), "icon");
    caret.setAttribute("aria-hidden", "true");
    if (setIcon(caret, iconFor("chevron-down"))) trigger.appendChild(caret);
    const popup = part(document.createElement("div"), "menu");
    for (const child of item.items) {
      if (child.kind === "separator") {
        const rule = part(document.createElement("div"), "menu-separator");
        rule.setAttribute("role", "separator");
        popup.appendChild(rule);
        continue;
      }
      if (child.kind !== "button" && child.kind !== "toggle" && child.kind !== "dialog") continue;
      menuItems.set(child.id, child);
      const entry = part(document.createElement("button"), "menu-item");
      entry.type = "button";
      entry.setAttribute("data-rte-menuitem", "");
      entry.setAttribute("data-rte-menu-item", child.id);
      const words = part(document.createElement("span"), "label");
      const keys = part(document.createElement("span"), "menu-keys");
      if (child.kind !== "dialog" && child.swatch) {
        // A color sample in front of the name; the name is still there for anyone who cannot see the color.
        const swatch = part(document.createElement("span"), "swatch");
        swatch.setAttribute("aria-hidden", "true");
        swatch.style.backgroundColor = child.swatch;
        entry.append(swatch);
      }
      entry.append(words, keys);
      popup.appendChild(entry);
    }
    host.append(trigger, popup);
    const menu = createMenu({
      trigger, menu: popup,
      // Kept on the screen: a menu opened from a button near the right edge of a narrow window slides back in.
      onOpen: () => {
        popup.style.translate = "";
        const box = popup.getBoundingClientRect();
        const width = document.documentElement.clientWidth;
        const dx = box.right > width - 4 ? width - 4 - box.right : box.left < 4 ? 4 - box.left : 0;
        if (dx !== 0) popup.style.translate = `${Math.round(dx)}px`;
      },
      onSelect: (entry) => {
        const id = entry.getAttribute("data-rte-menu-item") ?? "";
        const child = menuItems.get(id);
        // An entry that asks for something opens its dialog; focus comes back to the menu button when the dialog closes.
        if (child?.kind === "dialog") { openDialog(child, trigger); return; }
        if (toolbar.activate(id) && child?.kind === "toggle") {
          const now = toolbar.state(id);
          announcer.announce(message(now?.pressed ? "toggle.on" : "toggle.off", "", { label: labelOf(child) }));
        }
        editor.focus();
      },
    });
    for (const entry of popup.querySelectorAll<HTMLElement>("[data-rte-menu-item]")) {
      if (menuItems.get(entry.getAttribute("data-rte-menu-item") ?? "")?.kind === "toggle") entry.setAttribute("role", "menuitemcheckbox");
    }
    menus.push(menu);
    return host;
  }

  /** Words, keys and state for every entry of every menu. */
  function menuEntries(): void {
    for (const entry of toolbarEl.querySelectorAll<HTMLElement>("[data-rte-menu-item]")) {
      const id = entry.getAttribute("data-rte-menu-item") ?? "";
      const child = menuItems.get(id);
      const state = toolbar.state(id);
      if (!child || !state) continue;
      const label = labelOf(child);
      const words = entry.querySelector<HTMLElement>('[data-rte-part="label"]');
      if (words) words.textContent = label;
      const keys = entry.querySelector<HTMLElement>('[data-rte-part="menu-keys"]');
      if (keys) keys.textContent = state.shortcutLabel ?? "";
      if (state.shortcut) entry.setAttribute("aria-keyshortcuts", state.shortcut);
      else entry.removeAttribute("aria-keyshortcuts");
      // Unavailable entries stay reachable by keyboard; they only say they are unavailable.
      entry.setAttribute("aria-disabled", String(state.disabled));
      if (child.kind === "toggle") entry.setAttribute("aria-checked", String(state.pressed === true));
    }
  }

  function draw(): void {
    unbind?.();
    for (const menu of menus.splice(0)) menu.destroy();
    menuItems.clear();
    iconSpans.clear();
    // Forget the parts the toolbar drew last time (they are about to be replaced), and keep the ones drawn elsewhere, such as the find bar's.
    for (const name of ["button", "select", "separator", "icon", "label", "menu-host", "menu", "menu-item", "menu-separator", "menu-keys", "swatch"] as const) {
      const kept = new Set<HTMLElement>();
      for (const el of parts.get(name) ?? []) if (!toolbarEl.contains(el)) kept.add(el);
      parts.set(name, kept);
    }
    const controls: HTMLElement[] = [];
    let group: string | undefined;
    for (const item of toolbar.items) {
      const next = item.group ?? "";
      if (group !== undefined && next !== group && item.kind !== "separator") controls.push(part(document.createElement("span"), "separator"));
      group = next;
      const el = control(item);
      if (el) controls.push(el);
    }
    if (more) {
      part(more, "button").setAttribute("aria-label", message("toolbar.more"));
      more.setAttribute("data-rte-tip", message("toolbar.more"));
      controls.push(more);
    }
    toolbarEl.replaceChildren(...controls);
    // A menu opens itself (the headless menu listens on its own button), so only dialogs are opened from here.
    unbind = toolbar.bind(toolbarEl, { onOpen: (item, opener) => { if (item.kind === "dialog") openDialog(item, opener); else if (item.kind === "panel" && item.name === "source") sourceView?.toggle(opener); else if (item.kind === "panel" && item.name === "shortcuts") shortcuts.open(opener); else if (item.kind === "panel" && item.name === "fullscreen") setFullscreen(!filling); } });
    // Our click listener goes after the headless layer's, so by the time it runs the command has run and the state is the new one.
    toolbarEl.removeEventListener("click", onToolbarClick);
    toolbarEl.addEventListener("click", onToolbarClick);
    toolbarEl.setAttribute("aria-label", message("toolbar.label"));
    pressed();
    names();
    menuEntries();
    fit();
  }

  // ---- one row, when asked for: what does not fit is put away until More is pressed ----------------------------
  const more = config.overflow ? document.createElement("button") : undefined;
  let expanded = false;
  let fitting = false;
  let frame = 0;
  let shownBefore = "";
  const fit = (): void => {
    if (!more || !toolbarEl.isConnected) return;
    fitting = true;
    const inside = (el: Element): Element[] => [el, ...el.querySelectorAll("[data-rte-item]")];
    for (const el of toolbarEl.querySelectorAll("[data-rte-over]")) el.removeAttribute("data-rte-over");
    toolbarEl.removeAttribute("data-rte-expanded");
    more.hidden = true;
    toolbar.refresh();
    const wide = (): boolean => toolbarEl.scrollWidth > toolbarEl.clientWidth;
    if (!wide()) expanded = false;
    else {
      more.hidden = false;
      if (!expanded) {
        for (let child = more.previousElementSibling; child && wide(); child = child.previousElementSibling) {
          for (const el of inside(child)) el.setAttribute("data-rte-over", "");
        }
      }
    }
    toolbarEl.toggleAttribute("data-rte-expanded", expanded);
    more.setAttribute("aria-expanded", String(expanded));
    toolbar.refresh();
    fitting = false;
  };
  const fitSoon = (): void => { if (more && !frame) frame = requestAnimationFrame(() => { frame = 0; fit(); }); };
  // Measured again when the room changes, or when `visible` shows or hides something.
  let width = -1;
  const room = more && typeof ResizeObserver === "function" ? new ResizeObserver(() => { if (toolbarEl.clientWidth !== width) { width = toolbarEl.clientWidth; fitSoon(); } }) : undefined;
  if (more) {
    more.type = "button";
    more.textContent = "⋯";
    more.setAttribute("data-rte-item", "more");
    more.addEventListener("click", () => { expanded = !expanded; fit(); more.focus(); });
    toolbarEl.setAttribute("data-rte-one-row", "");
    room?.observe(toolbarEl);
    toolbar.subscribe(() => {
      if (fitting) return;
      const shown = toolbar.items.map((i) => (toolbar.state(i.id)?.hidden ? "0" : "1")).join("");
      if (shown !== shownBefore) { shownBefore = shown; fitSoon(); }
    });
  }

  /** Names for everything drawn: the accessible name and the tooltip, with the key that runs it. */
  function names(): void {
    for (const el of toolbarEl.querySelectorAll<HTMLElement>("[data-rte-item]")) {
      const id = el.getAttribute("data-rte-item") ?? "";
      const item = toolbar.items.find((i) => i.id === id);
      const state = toolbar.state(id);
      if (!item || !state) continue;
      const label = labelOf(item);
      el.setAttribute("aria-label", label);
      el.setAttribute("data-rte-tip", state.shortcutLabel ? `${label} (${state.shortcutLabel})` : label);
      if (el.tagName === "BUTTON") {
        const word = el.querySelector<HTMLElement>('[data-rte-part="label"]');
        if (word) word.textContent = label;
      }
    }
  }
  toolbar.subscribe(names);
  toolbar.subscribe(menuEntries);
  const stopRedraw = toolbar.subscribe(() => {
    // A change in which items exist (a plugin added or removed one) needs a redraw; a change in state does not.
    const ids = toolbar.items.map((i) => i.id).join("\u0000");
    if (ids !== drawn) { drawn = ids; draw(); }
  });
  let drawn = "";

  // Say what a toggle did, but only when a person pressed it, not when the caret moved.
  const onToolbarClick = (e: Event): void => {
    const el = (e.target as Element | null)?.closest<HTMLElement>("[data-rte-item]");
    if (!el) return;
    const item = toolbar.items.find((i) => i.id === el.getAttribute("data-rte-item"));
    const state = item ? toolbar.state(item.id) : undefined;
    if (item?.kind === "toggle" && state && !state.disabled) {
      const group = item.group === "align" || item.group === "lists";
      announcer.announce(group ? labelOf(item) : message(state.pressed ? "toggle.on" : "toggle.off", "", { label: labelOf(item) }));
    }
  };

  // ---- dialogs -------------------------------------------------------------------------------------------------
  function syncDialogs(): void {
    for (const [id, d] of dialogs) {
      const item = toolbar.items.find((i) => i.id === id) ?? menuItems.get(id);
      if (!item || item.kind !== "dialog") continue;
      d.title.textContent = labelOf(item);
      d.ok.textContent = message("dialog.ok");
      d.cancel.textContent = message("dialog.cancel");
      for (const [el, key, english] of d.words) el.textContent = message(key, english);
    }
  }

  function openDialog(item: Extract<UiItem, { kind: "dialog" }>, opener: HTMLElement): void {
    // A dialog that would change the document does not open when its command is unavailable (a read-only editor, say).
    if (!editor.commands.state(item.command).enabled) return;
    let entry = dialogs.get(item.id);
    if (!entry) {
      const element = part(document.createElement("dialog"), "dialog");
      const titleId = `rte-dialog-title-${++counter}`;
      element.setAttribute("aria-labelledby", titleId);
      element.setAttribute("data-rte-dialog", item.id);
      const form = document.createElement("form");
      form.noValidate = true;
      const title = part(document.createElement("h2"), "dialog-title");
      title.id = titleId;
      form.appendChild(title);
      const words: [HTMLElement, MessageKey, string][] = [];
      // The toolbar's Upload button, when a description is required, is this same dialog on its upload side: it says its fields in the Image dialog's words.
      const kid = item.id === "image-upload" ? "image" : item.id;
      for (const field of item.fields) {
        const inputId = `rte-field-${++counter}`;
        const label = part(document.createElement("label"), "field-label");
        label.htmlFor = inputId;
        words.push([label, keyOf.field(kid, field.name), field.label]);
        // A choice is a list to pick from, a textarea several lines; everything else is an input (they all read the same way: by name, with a value).
        const tag = field.type === "choice" ? "select" : field.type === "textarea" ? "textarea" : "input";
        const input = part(document.createElement(tag), "field") as HTMLInputElement;
        input.id = inputId;
        input.name = field.name;
        if (field.type === "choice") {
          for (const choice of field.choices ?? []) {
            const option = document.createElement("option");
            option.value = choice.value;
            words.push([option, keyOf.choice(kid, field.name, choice.value), choice.label]);
            input.appendChild(option);
          }
        } else if (tag === "input") {
          input.type = field.type === "checkbox" ? "checkbox" : "text";
          if (field.type === "url") input.inputMode = "url";
          input.autocomplete = "off";
        }
        if (field.required) input.required = true;
        const error = part(document.createElement("span"), "field-error");
        error.setAttribute("data-rte-error", field.name);
        // Each field sits in a row of its own, so a field with nothing to offer can be hidden with its label. A checkbox has its label after it.
        const row = part(document.createElement("div"), field.type === "checkbox" ? "field-check" : "field-row");
        row.setAttribute("data-rte-field", field.name);
        if (field.type === "checkbox") row.append(input, label, error);
        else row.append(label, input, error);
        form.append(row);
      }
      // A problem with the whole form (the command refused the values) is said here.
      const formError = part(document.createElement("p"), "dialog-error");
      formError.setAttribute("data-rte-error", "");
      formError.setAttribute("role", "alert");
      const actions = part(document.createElement("div"), "actions");
      const ok = part(document.createElement("button"), "action");
      ok.type = "submit";
      ok.setAttribute("data-primary", "");
      const cancel = part(document.createElement("button"), "action");
      cancel.type = "button";
      actions.append(cancel, ok);
      form.append(formError, actions);
      element.appendChild(form);
      root.appendChild(element);
      // The Image dialog gets an Upload tab and a drop zone when the editor can upload (the toolbar has the Upload image item).
      const image = item.id === "image-upload" || (item.id === "image" && toolbar.items.some((i) => i.id === "image-upload"))
        ? enhanceImageDialog({ itemId: item.id, form, dialog: element, part, message, words, editor, id: () => ++counter }) : undefined;
      // Focus goes back to whatever opened the dialog this time, so the opener is read when the dialog closes.
      const from = { opener };
      // The fields as the person sees them, so a problem names the field in the interface's language.
      const fields = (): Field[] => item.fields.map((f) => ({ ...f, label: message(keyOf.field(kid, f.name), f.label) }));
      let opened: unknown;
      const dialog = createFormDialog({
        dialog: element, form, editor, get opener() { return from.opener; }, fields,
        messages: () => ({ required: message("field.required", "", { label: "{label}" }), url: message("field.url", "", { label: "{label}" }), failed: message("dialog.failed"), choose: message("field.choose") }),
        schemes: () => editor.engine?.importOptions.linkSchemes,
        announce: (m) => announcer.announce(m),
        validate: (values) => {
          const own = image?.check();
          if (own) return own;
          const problem = item.validate?.(values, editor.snapshot);
          return problem && { message: message((problem.key ?? "") as MessageKey, problem.message), ...(problem.field ? { field: problem.field } : {}) };
        },
        onSubmit: (values) => {
          const started = image?.submit(values);
          if (started !== undefined) return started;
          if (editor.commands.run(item.command, values)) return;
          // The command changed nothing: fine when nothing was changed in the dialog either; otherwise it refused, and the dialog says so.
          const before = opened !== null && typeof opened === "object" ? (opened as Record<string, unknown>) : {};
          return Object.entries(values).every(([k, v]) => (typeof v === "boolean" ? (before[k] === true) === v : String(before[k] ?? "") === v));
        },
      });
      cancel.addEventListener("click", () => dialog.close("cancel"));
      entry = { dialog, element, form, title, ok, cancel, from, words, opened: (v) => { opened = v; }, ...(image ? { image } : {}) };
      dialogs.set(item.id, entry);
      speak(element);
      syncDialogs();
    }
    // Fill the dialog with what the command says is there now: the address of the link under the caret, say. A text value fills a
    // single-field dialog; an object fills the fields it names. A list of choices from the document comes from the command it names.
    const current = editor.commands.state(item.command).value;
    const values = current !== null && typeof current === "object" ? (current as Record<string, unknown>) : item.fields.length === 1 && item.fields[0] ? { [item.fields[0].name]: current } : {};
    const choices: Record<string, readonly FieldChoice[]> = {};
    for (const f of item.fields) {
      const list = f.choicesFrom ? editor.commands.state(f.choicesFrom).value : undefined;
      if (f.choicesFrom) choices[f.name] = Array.isArray(list) ? (list as FieldChoice[]) : [];
    }
    entry.opened(values);
    entry.image?.reset();
    entry.from.opener = opener;
    entry.dialog.open(values, choices);
  }

  // ---- go ---------------------------------------------------------------------------------------------------
  drawn = toolbar.items.map((i) => i.id).join("\u0000");
  applyStyle(options.style ?? {});
  // Made after the first look is applied, so the icons it draws are the ones the style gave.
  floating = options.selectionToolbar || options.contextMenu
    ? createFloating({
      editor, root, selectionToolbar: options.selectionToolbar === true, contextMenu: options.contextMenu === true,
      part: (el, name) => part(el, name as PartName), message: (key, fallback) => message(key as MessageKey, fallback), icon: (name) => iconFor(name),
      openDialog,
    })
    : undefined;
  speakAll();
  if (stopStatus) showStatus();

  return {
    root, toolbar,
    get fullscreen() { return filling; },
    setFullscreen,
    setStyle: applyStyle,
    announce: (m) => announcer.announce(m),
    destroy() {
      unbind?.();
      room?.disconnect();
      if (frame) cancelAnimationFrame(frame);
      for (const menu of menus.splice(0)) menu.destroy();
      tooltip.destroy();
      tipEl.remove();
      stopStatus?.();
      destroyed = true;
      stopFindWatch?.();
      findBar?.destroy();
      uploadList?.destroy();
      floating?.destroy();
      sourceView?.destroy();
      removeSourceItem?.();
      shortcuts.destroy();
      removeShortcutsItem();
      setFullscreen(false);
      root.removeEventListener("keydown", onEscape);
      removeFullscreenItem?.();
      if (statusTimer) clearTimeout(statusTimer);
      statusEl.remove();
      stopRedraw();
      toolbarEl.removeEventListener("click", onToolbarClick);
      for (const d of dialogs.values()) { d.dialog.destroy(); d.element.remove(); }
      announcer.destroy();
      toolbar.destroy();
      toolbarEl.remove();
      // The editing surface goes back where it was found: directly in the root.
      contentEl.replaceWith(...contentEl.childNodes);
      root.classList.remove("rte-root");
      for (const name of ["data-rte-theme", "data-rte-scheme", "data-rte-density", "data-rte-part"]) root.removeAttribute(name);
      for (const t of appliedTokens) root.style.removeProperty(t);
    },
  };
}
