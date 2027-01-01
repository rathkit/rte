// The styled interface: a toolbar and dialogs, built from the editor's interface items on the headless layer. Every element carries a
// stable data-rte-part so themes and utility classes can address it; the look comes from tokens (see @rathkit/rte-themes).
import type { UiItem } from "@rathkit/rte-core";
import { createAnnouncer, createMenu, createToolbar, createTooltip, type Menu } from "@rathkit/rte-headless";
import type { FindInfo } from "@rathkit/rte-core/find";
import type { FindBar } from "./findbar.ts";
import type { Floating } from "./floating.ts";
import { setIcon } from "./icon.ts";
import type { Shortcuts } from "./shortcuts.ts";
import type { SourceView } from "./source.ts";
import type { UploadList } from "./uploads.ts";
import type { Dialogs } from "./dialogs.ts";
import { keyOf, text, UI_ITEMS } from "./messages.ts";
import type { MessageKey, PartName, StyleProvider, Ui, UiEditor, UiOptions } from "./types.ts";

let counter = 0;

const sameEntries = (a: object | undefined, b: object | undefined): boolean => {
  const x = Object.entries(a ?? {});
  const y = Object.entries(b ?? {});
  return x.length === y.length && x.every(([k, v], i) => y[i]?.[0] === k && Object.is(y[i]?.[1], v));
};

/** Builds the styled interface round an editor: the toolbar and the dialogs, on the headless layer. */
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
  /**
   * A part whose code loads the first time it is needed. `load` fetches the module and returns what makes the part; the part is
   * made only if the interface is still there when the module arrives. `use` runs something on it (making it first), and does
   * nothing while the module is on its way, so a second press does not act twice.
   */
  const lazyPart = <T extends { destroy(): void }>(load: () => Promise<() => T>) => {
    let made: T | undefined;
    let loading = false;
    const make = (): Promise<T | undefined> => {
      if (made) return Promise.resolve(made);
      if (loading) return Promise.resolve(undefined);
      loading = true;
      return load().then((factory) => { if (!destroyed) made = factory(); return made; }, () => undefined).finally(() => { loading = false; });
    };
    return {
      get: (): T | undefined => made,
      use(run: (part: T) => void): void {
        if (made) run(made);
        else void make().then((part) => { if (part && !destroyed) run(part); });
      },
      /** Makes the part now, without running anything on it. */
      ensure(): void { void make(); },
      destroy(): void { made?.destroy(); made = undefined; },
    };
  };
  const loadFindBar = (): void => {
    if (findBar || findLoading || destroyed || !(editor.commands.state("find.set").value as FindInfo | undefined)?.open) return;
    findLoading = true;
    import("./findbar.ts").then(({ createFindBar }) => {
      // The interface may have been taken apart while the part was on its way: nothing is attached then.
      if (destroyed) return;
      findBar = createFindBar({
        editor, part: (el, name) => part(el, name as PartName), message: (key, fallback, values) => message(key as MessageKey, fallback, values), icon: (name) => iconFor(name), announce: (m) => announcer.announce(m),
        mount: (el) => { root.insertBefore(el, uploadList.get()?.element ?? contentEl); speak(el); },
      });
    }, () => undefined).finally(() => { findLoading = false; });
  };
  const stopFindWatch = editor.commands.list().some((c) => c.name === "find.set") ? editor.commands.subscribe("find.set", loadFindBar) : undefined;
  loadFindBar();
  // Image uploads in progress, when the editor can upload: a list between the toolbar and the writing area, made when the first file is
  // sent (the list is empty, and hidden, until then), so an editor that never uploads does not fetch its code.
  const uploadList = lazyPart<UploadList>(() => import("./uploads.ts").then(({ createUploadList }) => () => {
    const list = createUploadList({ editor, part: (el, name) => part(el, name as PartName), message: (key, fallback, values) => message(key as MessageKey, fallback, values), announce: (m) => announcer.announce(m) });
    root.insertBefore(list.element, contentEl);
    speak(list.element);
    return list;
  }));
  const hasUploads = editor.commands.list().some((c) => c.name === "image.upload");
  const watchUploads = (): void => { if (((editor.commands.state("image.upload").value as { readonly uploads?: readonly unknown[] } | undefined)?.uploads?.length ?? 0) > 0) uploadList.ensure(); };
  const stopUploadWatch = hasUploads ? editor.commands.subscribe("image.upload", watchUploads) : undefined;
  if (hasUploads) watchUploads();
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
  // Whatever closes a menu, a tip or the find bar with Escape takes the key for itself first. Heard on the whole page, and only while the
  // editor fills the window: a click on the button leaves the focus where it was, which can be outside the editor. A dialog of the page's own keeps its Escape.
  const onEscape = (e: KeyboardEvent): void => {
    if (e.key !== "Escape" || e.defaultPrevented) return;
    const at = e.composedPath()[0];
    if (at instanceof Element && !root.contains(at) && at.closest('dialog[open], [aria-modal="true"]')) return;
    e.preventDefault();
    setFullscreen(false);
  };
  const setFullscreen = (on: boolean): void => {
    if (on === filling) return;
    filling = on;
    if (on) root.ownerDocument.addEventListener("keydown", onEscape);
    else root.ownerDocument.removeEventListener("keydown", onEscape);
    const page = root.ownerDocument.documentElement;
    if (on) { overflowBefore = page.style.overflow; page.style.overflow = "hidden"; }
    else page.style.overflow = overflowBefore;
    root.toggleAttribute("data-rte-fullscreen", on);
    pressed();
  };
  // Named in draw(), once the style (and so the language) is known.
  const config = options.toolbar ?? {};
  const toolbar = createToolbar(editor, { slot, ...(config.layout !== undefined ? { layout: config.layout } : {}), ...(config.visible ? { visible: config.visible } : {}) });
  if (config.sticky) toolbarEl.setAttribute("data-rte-sticky", "");
  const shortcuts = lazyPart<Shortcuts>(() => import("./shortcuts.ts").then(({ createShortcuts }) => () => {
    const made = createShortcuts({ editor, root, part: (el, name) => part(el, name as PartName), message: (key, fallback) => message(key as MessageKey, fallback) });
    speak(root.lastElementChild as Element);
    return made;
  }));
  const sourceView = editor.getHtml ? lazyPart<SourceView>(() => import("./source.ts").then(({ createSourceView }) => () => createSourceView({ editor, content: contentEl, toolbar: toolbarEl, part: (el, name) => part(el, name as PartName), message: (key) => message(key as MessageKey), announce: (m) => announcer.announce(m) }))) : undefined;

  // ---- look: theme attributes, tokens, classes, icons, words --------------------------------------------------
  const iconSpans = new Map<HTMLElement, string>();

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
      draw(); findBar?.refresh(); uploadList.get()?.refresh(); shortcuts.get()?.refresh(); sourceView?.get()?.refresh(); floating?.get()?.refresh();
      if (statusEl.isConnected) showStatus();
    }
    syncDialogs();
  }

  function iconFor(name: string | undefined): string | (() => Node) | undefined {
    return name === undefined ? undefined : style.icons?.[name];
  }

  // ---- the toolbar ---------------------------------------------------------------------------------------------
  let unbind: (() => void) | undefined;
  // The selection toolbar and the context menu, only when asked for. Their code is fetched as soon as the interface is made (they
  // listen for the selection and the right button from the start), but not with it, so an interface without them never fetches it.
  const floating = options.selectionToolbar || options.contextMenu
    ? lazyPart<Floating>(() => import("./floating.ts").then(({ createFloating }) => () => {
      const made = createFloating({
        editor, root, selectionToolbar: options.selectionToolbar === true, contextMenu: options.contextMenu === true,
        part: (el, name) => part(el, name as PartName), message: (key, fallback) => message(key as MessageKey, fallback), icon: (name) => iconFor(name),
        openDialog,
      });
      speakAll();
      return made;
    }))
    : undefined;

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
    unbind = toolbar.bind(toolbarEl, { onOpen: (item, opener) => { if (item.kind === "dialog") openDialog(item, opener); else if (item.kind === "panel" && item.name === "source") sourceView?.use((view) => view.toggle(opener)); else if (item.kind === "panel" && item.name === "shortcuts") shortcuts.use((list) => list.open(opener)); else if (item.kind === "panel" && item.name === "fullscreen") setFullscreen(!filling); } });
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
  // The code that builds the dialogs loads the first time one is opened; a second press while it is on its way changes nothing.
  let dialogs: Dialogs | undefined;
  let dialogsLoading: Promise<void> | undefined;
  const syncDialogs = (): void => dialogs?.sync();
  function openDialog(item: Extract<UiItem, { kind: "dialog" }>, opener: HTMLElement): void {
    // A dialog that would change the document does not open when its command is unavailable (a read-only editor, say).
    if (!editor.commands.state(item.command).enabled) return;
    if (dialogs) { dialogs.open(item, opener); return; }
    if (pendingDialogs.has(item.id)) return;
    pendingDialogs.add(item.id);
    dialogsLoading ??= import("./dialogs.ts").then(({ createDialogs }) => {
      if (destroyed) return;
      dialogs = createDialogs({
        editor, root, part: (el, name) => part(el, name), message: (key, fallback, values) => message(key, fallback, values), announce: (m) => announcer.announce(m),
        speak, nextId: () => ++counter, itemById: (id) => toolbar.items.find((i) => i.id === id) ?? menuItems.get(id), labelOf, hasItem: (id) => editor.ui.items(slot).some((i) => i.id === id),
      });
    }, () => { dialogsLoading = undefined; });
    void dialogsLoading.then(() => {
      pendingDialogs.delete(item.id);
      // Not if the interface was taken apart on the way, or the dialog is not wanted any more (the command is unavailable now).
      if (dialogs && !destroyed) dialogs.open(item, opener);
    });
  }
  const pendingDialogs = new Set<string>();

  // ---- go ---------------------------------------------------------------------------------------------------
  drawn = toolbar.items.map((i) => i.id).join("\u0000");
  applyStyle(options.style ?? {});
  // Made after the first look is applied, so the icons it draws are the ones the style gave.
  floating?.ensure();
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
      stopUploadWatch?.();
      uploadList.destroy();
      floating?.destroy();
      sourceView?.destroy();
      removeSourceItem?.();
      shortcuts.destroy();
      removeShortcutsItem();
      setFullscreen(false);
      removeFullscreenItem?.();
      if (statusTimer) clearTimeout(statusTimer);
      statusEl.remove();
      stopRedraw();
      toolbarEl.removeEventListener("click", onToolbarClick);
      dialogs?.destroy();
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
