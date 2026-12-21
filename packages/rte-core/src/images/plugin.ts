// The image policy: how pasted and dropped images get into a document without making it huge or unsafe. Raster images are
// uploaded through a function the host provides, or embedded when small enough; larger ones are left out and reported. The
// bytes of a file must match the type it claims. (SVG is cleaned by the svg plugin, if the editor has it.)
import { encodeBase64 } from "../base64.ts";
import { checkImageSrc } from "../import.ts";
import type { Block, Inline } from "../model.ts";
import { clampPos, kindAt, pathKey, type Pos } from "../path.ts";
import { mapAnchor } from "./anchor.ts";
import type { CommandContext } from "../commands.ts";
import type { FileLike, Plugin } from "../plugin.ts";
import { collectImages, isDataImage, mapImages, readDataImage, rewriteImages } from "./images.ts";

/** What an upload is given besides the file: a signal that aborts when the person cancels, and a way to report how far it has got. A function that ignores both still works. */
export interface UploadControl {
  /** Aborted when the person cancels the upload (or removes it from the list). Pass it to `fetch`, or stop sending. */
  readonly signal: AbortSignal;
  /** Tells how much has been sent, from 0 to 1 (values outside that are clamped; anything else is ignored). Drives the progress bar. */
  readonly progress: (fraction: number) => void;
}

/** What an upload function is given besides the file: a signal that aborts when the person cancels, and a way to report how far it has got. A function that ignores both still works. */
export interface ImageUploadContext {
  /** Aborted when the person cancels the upload (or removes it from the list). Pass it to `fetch`, or stop sending. */
  readonly signal: AbortSignal;
  /** Tells how much has been sent, from 0 to 1 (values outside that are clamped; anything else, and anything after the abort, is ignored). Drives the progress bar. */
  readonly onProgress: (fraction: number) => void;
}

/** What an upload function answers with: where the image is now, and optionally how big it is, so the page does not jump when it loads. */
export interface ImageUploadResult {
  /** The address of the stored image. It is checked as a pasted image address is: a script address or a bad data address is refused. */
  readonly url: string;
  /** The image's own size in pixels, written to the image as width and height. Whole numbers from 1 to 10000; anything else is dropped. */
  readonly width?: number;
  readonly height?: number;
}

/** Stores one image file on the host's own server. Rejecting with an `Error` fails the upload, and the message is the reason shown to the person. */
export type ImageUploader = (file: File, context: ImageUploadContext) => Promise<ImageUploadResult>;

/** An upload in progress, or one that failed and can be retried, as `image.upload`'s state lists it. */
export interface ImageUpload {
  readonly id: number;
  readonly name: string;
  readonly type: string;
  readonly size: number;
  /** From 0 to 1; stays 0 when the upload function does not report it. */
  readonly progress: number;
  readonly status: "uploading" | "failed";
  /** Why it failed, for a person to read. */
  readonly error?: string;
}

/**
 * How images are handled: where they are uploaded, how large an embedded or accepted image may be, lazy and fluid output, the alt
 * requirement, and what is told when one is left out.
 */
export interface ImagesOptions {
  /**
   * Stores an image on the host's own server and returns its address, and optionally its size. When set, pasted, dropped and
   * chosen raster images are uploaded instead of being embedded in the document, so documents stay small. Nothing is sent
   * anywhere without it. If `uploadImage` is also given, this one is used (and the conflict is reported once).
   */
  readonly upload?: ImageUploader;
  /**
   * Stores an image and returns its address.
   * @deprecated Use `upload`, which also takes the image's size and is given a real `File`. This still works, reports a `deprecated` warning once, and will be removed in 1.0.
   */
  readonly uploadImage?: (file: Blob, info: { readonly name: string; readonly type: string; readonly size: number }, control: UploadControl) => Promise<string>;
  /** Largest raster image, in bytes, that is embedded when there is no `uploadImage`. Default 512 KB. */
  readonly maxInlineImageBytes?: number;
  /** Largest image file that is read at all, in bytes. Default 20 MB. */
  readonly maxImageFileBytes?: number;
  /** Writes `loading="lazy" decoding="async"` on exported images, so a page that shows the HTML loads them as they are scrolled to. Off by default. */
  readonly lazyImages?: boolean;
  /** Writes `max-width: 100%; height: auto;` on exported images so they shrink to fit a narrow screen. Their width and height attributes stay, so the page does not jump while they load. Off by default. */
  readonly fluidImages?: boolean;
  /**
   * Makes the image dialogs, and the `image.insert` command, need a description, or the "Decorative image" box (an empty `alt`, which tells a
   * screen reader to skip it). Pasted and dropped images still go in, but each one without a description is reported (code `image-needs-alt`),
   * so the host can ask for it. The properties dialog's value then also has `decorative`. Off by default.
   */
  readonly requireAlt?: boolean;
  /** Called when an image is left out, with the reason, so the host can tell the person. */
  readonly onImageRejected?: (info: { readonly reason: "too-large" | "unsupported" | "upload-failed"; readonly type: string; readonly size: number }) => void;
}

export function images(options: ImagesOptions = {}): Plugin {
  const maxInline = options.maxInlineImageBytes ?? 512 * 1024;
  const maxFile = options.maxImageFileBytes ?? 20_000_000;
  const legacy = options.uploadImage;
  // The one function that sends a file; the deprecated option is adapted to it.
  const upload: ImageUploader | undefined = options.upload ?? (legacy
    ? async (file, { signal, onProgress }) => ({ url: await legacy(file, { name: file.name, type: file.type, size: file.size }, { signal, progress: onProgress }) })
    : undefined);
  const rejected = options.onImageRejected;
  const requireAlt = options.requireAlt === true;
  const PROBLEMS = { "item.image.alt-needed": "Describe the image, or tick Decorative image.", "item.image-properties.alt-needed": "Describe the image, or tick Decorative image." } as const;

  return {
    id: "rathkit.images",
    api: "1",
    setup(host) {
      if (options.upload && legacy) host.editor.report({ code: "bad-option", message: "Both upload and uploadImage are set; upload is used and uploadImage is ignored." });
      else if (legacy) host.editor.report({ code: "deprecated", message: "The uploadImage option is deprecated and goes in 1.0. Use upload, which is given the file and answers { url, width?, height? }." });
      if (options.lazyImages || options.fluidImages) host.exportOptions({ ...(options.lazyImages ? { lazyImages: true } : {}), ...(options.fluidImages ? { fluidImages: true } : {}) });
      const sanitizeSvg = (): ((dataUrl: string) => string | undefined) | undefined => host.editor.importOptions.sanitizeSvg;
      const reject = (reason: "too-large" | "unsupported" | "upload-failed", type: string, size: number): undefined => {
        rejected?.({ reason, type, size });
        return undefined;
      };

      // ---- tracked uploads: what is being sent, how far it is, and what failed ------------------------------------
      const STATE_ID = "rathkit.images";
      const NONE: { readonly uploads: readonly ImageUpload[] } = { uploads: [] };
      const stateOf = (snap: { readonly plugins: Readonly<Record<string, unknown>> }): { readonly uploads: readonly ImageUpload[] } => (snap.plugins[STATE_ID] as typeof NONE | undefined) ?? NONE;
      let nextId = 1;
      const live = new Map<number, AbortController>();
      // What a started upload keeps for later: the file (to send again), its description, and where it was started, followed through the edits made meanwhile.
      const kept = new Map<number, { readonly file: FileLike; readonly alt?: string; at?: Pos }>();
      let lastDoc = host.editor.snapshot.doc;
      const follow = (doc: typeof lastDoc): void => {
        for (const entry of kept.values()) if (entry.at) { const at = mapAnchor(lastDoc, doc, entry.at); if (at) entry.at = at; else delete entry.at; }
        lastDoc = doc;
      };
      const stopFollowing = host.editor.select((snapshot) => snapshot.doc, follow);
      type Change = { readonly add?: ImageUpload; readonly id?: number; readonly set?: Partial<ImageUpload>; readonly remove?: boolean };
      const track = (change: Change): void => { host.editor.commands.run("image.upload.update", change); };

      /** A size in pixels from a number or text like "300" or "300px": a whole number from 1 to 10000, else undefined; null and "" clear it. */
      const sizeOf = (value: number | string | null | undefined): number | null | undefined => {
        if (value === null || value === "") return null;
        const n = typeof value === "number" ? value : /^\d{1,5}(px)?$/.test(String(value).trim()) ? Number.parseInt(String(value), 10) : Number.NaN;
        return Number.isInteger(n) && n >= 1 && n <= 10000 ? n : undefined;
      };
      /** An uploaded image's address (checked) and size (kept only if it is a sensible one). */
      interface Stored { readonly src: string; readonly width?: number; readonly height?: number }
      const dims = (result: ImageUploadResult | string | undefined): Stored | undefined => {
        const url = typeof result === "string" ? result : result?.url;
        const src = typeof url === "string" ? checkImageSrc(url) : undefined;
        if (!src) return undefined;
        const w = typeof result === "object" && typeof result.width === "number" ? sizeOf(result.width) : undefined;
        const h = typeof result === "object" && typeof result.height === "number" ? sizeOf(result.height) : undefined;
        return { src, ...(w ? { width: w } : {}), ...(h ? { height: h } : {}) };
      };
      const imageOf = (stored: Stored, alt?: string): Extract<Inline, { type: "image" }> => ({ type: "image", src: stored.src, ...(alt !== undefined ? { alt } : {}), ...(stored.width ? { width: stored.width } : {}), ...(stored.height ? { height: stored.height } : {}) });

      /** Sends a file or embedded image and returns its address, checked, or undefined (and reports why). `keepFailed` leaves a failure in the list to retry. */
      const send = async (file: File, id: number, keepFailed: boolean): Promise<Stored | undefined> => {
        const controller = new AbortController();
        live.set(id, controller);
        let last = 0;
        const context: ImageUploadContext = {
          signal: controller.signal,
          onProgress: (fraction) => {
            if (typeof fraction !== "number" || !Number.isFinite(fraction) || controller.signal.aborted) return;
            const progress = Math.min(1, Math.max(0, fraction));
            if (progress !== last) { last = progress; track({ id, set: { progress } }); }
          },
        };
        try {
          // Cancelling ends the wait at once, even when the host's function ignores the signal and keeps going.
          const cancelled = new Promise<undefined>((resolve) => controller.signal.addEventListener("abort", () => resolve(undefined), { once: true }));
          const result = await Promise.race([upload?.(file, context), cancelled]);
          if (controller.signal.aborted) return undefined;
          track({ id, remove: true });
          return dims(result) ?? reject("unsupported", file.type, file.size);
        } catch (error) {
          if (controller.signal.aborted) return undefined;
          const why = error instanceof Error ? error.message : String(error);
          host.editor.report({ code: "upload-failed", message: `Uploading an image failed: ${why}`, error });
          reject("upload-failed", file.type, file.size);
          track(keepFailed ? { id, set: { status: "failed", error: why } } : { id, remove: true });
          return undefined;
        } finally {
          live.delete(id);
        }
      };
      /** The file an upload function is given: always a `File`. */
      const asFile = async (file: FileLike): Promise<File> => file instanceof File ? file : new File([await file.arrayBuffer()], file.name || "image", { type: file.type });
      /** Uploads a file or embedded image that nothing keeps for a retry (paste and drop): it shows in the list while it is sent. */
      const uploadAddress = (file: File): Promise<Stored | undefined> => {
        const id = nextId++;
        track({ add: { id, name: (file as { name?: string }).name ?? "image", type: file.type, size: file.size, progress: 0, status: "uploading" } });
        return send(file, id, false);
      };

      // Pasted content: images that arrive inside it as data addresses are uploaded, or left out when too big to embed.
      host.pasteTransform((blocks) => {
        const embedded = collectImages(blocks).filter((image) => isDataImage(image) && !/^data:image\/svg/i.test(image.src));
        if (embedded.length === 0) return blocks;
        if (upload) {
          return rewriteImages(blocks, async (image) => {
            const info = readDataImage(image.src);
            if (!info) return image;
            const stored = await uploadAddress(new File([info.bytes as never], `image.${info.type.slice(6).replace("jpeg", "jpg").replace(/\+.*/, "")}`, { type: info.type }));
            return stored ? { ...image, ...imageOf(stored) } : undefined;
          });
        }
        return mapImages(blocks, (image) => {
          const info = readDataImage(image.src);
          if (!info || info.bytes.length <= maxInline) return image;
          return reject("too-large", info.type, info.bytes.length);
        });
      });

      // Files: SVG is cleaned and embedded; raster images are uploaded, or embedded if small. The bytes must match the type.
      const imageFromFile = async (file: FileLike): Promise<Block | undefined> => {
        if (!file.type.startsWith("image/")) return undefined;
        if (file.size > maxFile) return reject("too-large", file.type, file.size);
        if (file.type === "image/svg+xml") {
          const clean = sanitizeSvg();
          const bytes = new TextEncoder().encode(await file.text());
          const src = clean?.(`data:image/svg+xml;base64,${encodeBase64(bytes)}`);
          return src ? { type: "p", content: [{ type: "image", src }] } : reject("unsupported", file.type, file.size);
        }
        // The first bytes must match the type the file claims before anything else is done with it.
        const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
        if (!checkImageSrc(`data:${file.type};base64,${encodeBase64(head)}`)) return reject("unsupported", file.type, file.size);
        if (upload) {
          const stored = await uploadAddress(await asFile(file));
          return stored ? { type: "p", content: [imageOf(stored)] } : undefined;
        }
        if (file.size > maxInline) return reject("too-large", file.type, file.size);
        const src = checkImageSrc(`data:${file.type};base64,${encodeBase64(new Uint8Array(await file.arrayBuffer()))}`);
        return src ? { type: "p", content: [{ type: "image", src }] } : reject("unsupported", file.type, file.size);
      };
      /** Puts an image at the caret (in place of a selection), or at `at` when that is given and still there, as one history step. Not in a code block. */
      const insertImage = (ctx: CommandContext, image: Inline, at?: Pos): boolean => {
        const { ops } = host;
        return ctx.apply("image", (doc, sel) => {
          if (at && kindAt(doc, at.path) !== undefined) {
            // Where the upload was started: the person's own selection stays where it was, moved along if the image goes before it.
            const pos = clampPos(doc, at);
            if (ops.kindAt(doc, pos.path) === "pre") return { doc, selection: sel };
            const content = ops.getContent(doc, pos.path);
            const next = ops.normalizeInline([...ops.sliceInline(content, 0, pos.offset), image, ...ops.sliceInline(content, pos.offset)]);
            const shift = (p: Pos): Pos => pathKey(p.path) === pathKey(pos.path) && p.offset >= pos.offset ? { path: p.path, offset: p.offset + 1 } : p;
            return { doc: ops.setContent(doc, pos.path, next), selection: { anchor: shift(sel.anchor), focus: shift(sel.focus) } };
          }
          const cleared = ops.deleteSelection(doc, sel);
          const pos = cleared.selection.anchor;
          if (ops.kindAt(cleared.doc, pos.path) === "pre") return { doc, selection: sel };
          const content = ops.getContent(cleared.doc, pos.path);
          const next = ops.normalizeInline([...ops.sliceInline(content, 0, pos.offset), image, ...ops.sliceInline(content, pos.offset)]);
          return { doc: ops.setContent(cleared.doc, pos.path, next), selection: ops.caret({ path: pos.path, offset: pos.offset + 1 }) };
        });
      };
      // Inserting an image by address: the same check as anything that arrives by paste, so a script address or a bad data address is refused.
      host.command({
        name: "image.insert", label: "Image",
        run: (ctx, arg: { readonly src?: string; readonly alt?: string; readonly decorative?: boolean } | undefined) => {
          const src = typeof arg?.src === "string" ? host.ops.checkImageSrc(arg.src.trim(), undefined, sanitizeSvg()) : undefined;
          if (!src) return false;
          const described = typeof arg?.alt === "string" && arg.alt.trim() !== "" ? arg.alt.trim() : undefined;
          if (requireAlt && described === undefined && arg?.decorative !== true) return false;
          const alt = described ?? (arg?.decorative === true ? "" : undefined);
          const image: Inline = { type: "image", src, ...(alt !== undefined ? { alt } : {}) };
          return insertImage(ctx, image);
        },
        state: (snap) => ({ enabled: host.ops.kindAt(snap.doc, snap.selection.focus.path) !== "pre" }),
      });
      // ---- image.upload: choose a file, watch it go, cancel or retry it ---------------------------------------------
      const insertUploaded = (image: Inline, at?: Pos): void => {
        // Files started together at one place go in one after the other, in the order they arrive.
        const same = at ? [...kept.values()].filter((e) => e.at?.offset === at.offset && pathKey(e.at.path) === pathKey(at.path)) : [];
        if (host.editor.commands.run("image.upload.done", { image, ...(at ? { at } : {}) })) {
          follow(host.editor.snapshot.doc);
          for (const e of same) if (e.at) e.at = { path: e.at.path, offset: e.at.offset + 1 };
        } else if (!host.editor.snapshot.readOnly) reject("unsupported", "image", 0);
        if (requireAlt && image.type === "image" && image.alt === undefined) host.editor.report({ code: "image-needs-alt", message: "An image was added without a description (alt text)." });
      };
      /** Starts one chosen file: a raster image is sent (and can be cancelled or retried), anything else the editor embeds is embedded now. */
      const begin = async (file: FileLike, alt: string | undefined, at: Pos | undefined): Promise<void> => {
        if (file.type === "image/svg+xml" || !upload) {
          const block = await imageFromFile(file);
          const image = block?.type === "p" ? block.content.find((n): n is Extract<Inline, { type: "image" }> => n.type === "image") : undefined;
          if (image) insertUploaded(alt === undefined ? image : { ...image, alt }, at);
          return;
        }
        const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
        if (!checkImageSrc(`data:${file.type};base64,${encodeBase64(head)}`)) { reject("unsupported", file.type, file.size); return; }
        const id = nextId++;
        kept.set(id, { file, ...(alt !== undefined ? { alt } : {}), ...(at ? { at } : {}) });
        track({ add: { id, name: file.name || "image", type: file.type, size: file.size, progress: 0, status: "uploading" } });
        await finishUpload(id);
      };
      const finishUpload = async (id: number): Promise<void> => {
        const entry = kept.get(id);
        if (!entry) return;
        const stored = await send(await asFile(entry.file), id, true);
        if (stored && kept.delete(id)) insertUploaded(imageOf(stored, entry.alt), entry.at);
        else if (!stateOf(host.editor.snapshot).uploads.some((u) => u.id === id)) kept.delete(id);
      };
      host.command({
        name: "image.upload", label: "Upload image",
        run: (ctx, arg: { readonly file?: FileLike; readonly alt?: string; readonly decorative?: boolean; readonly at?: Pos } | undefined) => {
          const file = arg?.file;
          if (!file || typeof file.type !== "string" || !file.type.startsWith("image/")) return false;
          if (file.size > maxFile) { reject("too-large", file.type, file.size); return false; }
          const described = typeof arg?.alt === "string" && arg.alt.trim() !== "" ? arg.alt.trim() : undefined;
          void begin(file, described ?? (arg?.decorative === true ? "" : undefined), arg?.at ?? ctx.snapshot.selection.focus);
          return true;
        },
        // The list of uploads: the same object until something about them changes.
        state: (snap) => ({ value: stateOf(snap) }),
      });
      host.command({
        name: "image.upload.cancel", label: "Cancel upload",
        run: (_ctx, arg: { readonly id?: number } | undefined) => {
          const id = arg?.id;
          if (typeof id !== "number" || !stateOf(host.editor.snapshot).uploads.some((u) => u.id === id)) return false;
          live.get(id)?.abort();
          live.delete(id);
          kept.delete(id);
          track({ id, remove: true });
          return true;
        },
      });
      host.command({
        name: "image.upload.retry", label: "Try the upload again",
        run: (_ctx, arg: { readonly id?: number } | undefined) => {
          const id = arg?.id;
          if (typeof id !== "number" || !kept.has(id) || stateOf(host.editor.snapshot).uploads.find((u) => u.id === id)?.status !== "failed") return false;
          track({ id, set: { status: "uploading", progress: 0 } });
          void finishUpload(id);
          return true;
        },
      });
      // Internal: the list changes (from the upload function's own progress and answers), and an uploaded image is put in.
      host.command({
        name: "image.upload.update", label: "Update uploads",
        run: (ctx, change: Change) => {
          const now = stateOf(ctx.snapshot).uploads;
          const next = change.add ? [...now, change.add]
            : change.remove ? now.filter((u) => u.id !== change.id)
              : now.map((u) => {
                if (u.id !== change.id) return u;
                const { error: _e, ...rest } = u;
                void _e;
                return { ...rest, ...(change.set?.status === "uploading" ? {} : u.error !== undefined ? { error: u.error } : {}), ...change.set } as ImageUpload;
              });
          if (next.length === now.length && !change.add && !change.remove && next.every((u, i) => u === now[i])) return false;
          ctx.setPluginState(STATE_ID, { uploads: next });
          return true;
        },
      });
      host.command({
        name: "image.upload.done", label: "Insert uploaded image",
        run: (ctx, arg: { readonly image: Inline; readonly at?: Pos }) => insertImage(ctx, arg.image, arg.at),
      });
      // The toolbar button's command: the browser's file picker, then `image.upload` for each file chosen. Not available without a page.
      host.command({
        name: "image.upload.pick", label: "Upload image",
        run: () => {
          // Only what is used of the page, so that the engine needs no DOM types and still runs where there is no page.
          interface Picker { type: string; accept: string; multiple: boolean; readonly files: ArrayLike<FileLike> | null; addEventListener(type: "change", listener: () => void): void; click(): void }
          const page = (globalThis as { document?: { createElement(tag: "input"): Picker } }).document;
          if (!page) return false;
          const input = page.createElement("input");
          input.type = "file";
          input.accept = "image/*";
          input.multiple = true;
          input.addEventListener("change", () => { for (const file of Array.from(input.files ?? [])) host.editor.commands.run("image.upload", { file }); });
          input.click();
          return true;
        },
        state: () => ({ enabled: (globalThis as { document?: unknown }).document !== undefined }),
      });
      // Changing the image that is selected: its description, and its size (a drag on its corner runs this with a width).
      type Update = { readonly alt?: string | null; readonly decorative?: boolean; readonly width?: number | string | null; readonly height?: number | string | null; readonly align?: string | null; readonly caption?: string | null; readonly path?: readonly number[]; readonly offset?: number };
      host.command({
        name: "image.update", label: "Image properties",
        run: (ctx, arg: Update | undefined) => {
          const { ops } = host;
          const width = arg?.width === undefined ? undefined : sizeOf(arg.width);
          const height = arg?.height === undefined ? undefined : sizeOf(arg.height);
          if (width === undefined && arg?.width !== undefined) return false;
          if (height === undefined && arg?.height !== undefined) return false;
          const aligns = ["left", "right", "center"] as const;
          const align = arg?.align === undefined ? undefined : arg.align === null || arg.align === "" || arg.align === "none" ? null : aligns.find((a) => a === arg.align);
          if (align === undefined && arg?.align !== undefined) return false;
          // A description in the text, or the decorative mark (an empty alt, which replaces a description and is replaced by one).
          const described = typeof arg?.alt === "string" && arg.alt.trim() !== "" ? arg.alt.trim() : undefined;
          if (requireAlt && described === undefined && arg?.decorative !== true && arg?.alt !== undefined) return false;
          return ctx.apply("image", (doc, sel) => {
            const target = arg?.path ? { path: [...arg.path], offset: arg.offset ?? 0 } : ops.selectedImage(doc, sel);
            if (!target) return { doc, selection: sel };
            const content = ops.getContent(doc, target.path);
            const node = ops.sliceInline(content, target.offset, target.offset + 1)[0];
            if (node?.type !== "image") return { doc, selection: sel };
            const { alt: _a, width: _w, height: _h, align: _l, caption: _c, ...rest } = node;
            void [_a, _w, _h, _l, _c];
            const alt = described !== undefined ? described : arg?.decorative === true ? "" : arg?.alt !== undefined ? undefined : node.alt;
            // A width alone keeps the picture's proportions: the old height would not.
            const newWidth = width === undefined ? node.width : width ?? undefined;
            const newHeight = height === undefined ? (width === undefined ? node.height : undefined) : height ?? undefined;
            const newAlign = align === undefined ? node.align : align ?? undefined;
            // A caption shows under an image alone in its paragraph; beside text it is kept, and comes back when the text goes.
            const newCaption = arg?.caption === undefined ? node.caption : arg.caption === null || arg.caption.trim() === "" ? undefined : arg.caption.trim();
            const changed: Inline = { ...rest, ...(alt !== undefined ? { alt } : {}), ...(newWidth !== undefined ? { width: newWidth } : {}), ...(newHeight !== undefined ? { height: newHeight } : {}), ...(newAlign ? { align: newAlign } : {}), ...(newCaption ? { caption: newCaption } : {}) };
            const next = ops.normalizeInline([...ops.sliceInline(content, 0, target.offset), changed, ...ops.sliceInline(content, target.offset + 1)]);
            return { doc: ops.setContent(doc, target.path, next), selection: sel };
          });
        },
        state: (snap) => {
          const picked = host.ops.selectedImage(snap.doc, snap.selection);
          return picked ? { enabled: true, active: true, value: valueOf(picked.image) } : { enabled: false };
        },
      });
      // What the properties dialog starts with: text, since that is what its fields hold. The same object while nothing about the image changed.
      let lastImage: { image: Inline; value: Record<string, string | boolean> } | undefined;
      const valueOf = (image: Extract<Inline, { type: "image" }>): Record<string, string | boolean> => {
        if (lastImage?.image === image) return lastImage.value;
        lastImage = { image, value: { alt: image.alt ?? "", width: image.width === undefined ? "" : String(image.width), height: image.height === undefined ? "" : String(image.height), align: image.align ?? "", caption: image.caption ?? "", ...(requireAlt ? { decorative: image.alt === "" } : {}) } };
        return lastImage.value;
      };
      const decorativeBox = requireAlt ? [{ name: "decorative", type: "checkbox" as const, label: "Decorative image (nothing to describe)" }] : [];
      /** With `requireAlt`, a dialog needs a description or the decorative box. */
      const altCheck = (id: "image" | "image-properties") => requireAlt ? {
        messages: PROBLEMS,
        validate: (values: Readonly<Record<string, string | boolean>>) => String(values.alt ?? "").trim() === "" && values.decorative !== true
          ? { field: "alt", key: `item.${id}.alt-needed`, message: PROBLEMS[`item.${id}.alt-needed`] } : undefined,
      } : {};
      host.ui("toolbar.main", {
        kind: "dialog", id: "image-properties", command: "image.update", label: "Image properties", icon: "image-properties", group: "insert", order: 4, ...altCheck("image-properties"),
        fields: [
          { name: "alt", type: "text", label: "Description for people who cannot see the image" },
          ...decorativeBox,
          { name: "width", type: "text", label: "Width in px (empty for the image's own)" },
          { name: "height", type: "text", label: "Height in px (empty to keep the proportions)" },
          { name: "align", type: "choice", label: "Position", choices: [{ value: "", label: "In the line" }, { value: "left", label: "Left, text wraps round it" }, { value: "right", label: "Right, text wraps round it" }, { value: "center", label: "Centered on its own line" }] },
          { name: "caption", type: "text", label: "Caption (shown under an image that is alone in its paragraph)" },
        ],
      });
      host.ui("toolbar.main", {
        kind: "dialog", id: "image", command: "image.insert", label: "Image", icon: "image", group: "insert", order: 3,
        fields: [
          { name: "src", type: "url", label: "Address", required: true },
          { name: "alt", type: "text", label: "Description for people who cannot see the image" },
          ...decorativeBox,
        ],
        ...altCheck("image"),
      });
      // Pasted and dropped images go in without a description; with requireAlt, each is reported so the host can ask for one.
      const flagMissingAlt = <T extends readonly Block[]>(blocks: T): T => {
        const missing = collectImages(blocks).filter((image) => image.alt === undefined).length;
        if (missing > 0) host.editor.report({ code: "image-needs-alt", message: `${missing === 1 ? "An image was" : `${missing} images were`} added without a description (alt text).` });
        return blocks;
      };
      if (requireAlt) host.pasteTransform((blocks) => flagMissingAlt(blocks));
      // A button for choosing a file, when the host has somewhere to send it (embedding every picked file would make large documents).
      // With requireAlt the button cannot send a file before it has a description, so it opens a dialog (the Image dialog's upload side) instead of the file chooser.
      if (upload) host.ui("toolbar.main", requireAlt
        ? { kind: "dialog", id: "image-upload", command: "image.upload", label: "Upload image", icon: "image-upload", group: "insert", order: 3.5, fields: [{ name: "alt", type: "text", label: "Description for people who cannot see the image" }, ...decorativeBox], ...altCheck("image") }
        : { kind: "button", id: "image-upload", command: "image.upload.pick", label: "Upload image", icon: "image-upload", group: "insert", order: 3.5 });
      host.fileHandler(async (files) => {
        // With somewhere to send them, raster images are started here, where they were dropped, and put in when they arrive (not waited for).
        const at = host.editor.snapshot.selection.focus;
        const now = upload ? files.filter((file) => {
          if (!file.type.startsWith("image/") || file.type === "image/svg+xml") return true;
          if (file.size > maxFile) reject("too-large", file.type, file.size); else void begin(file, undefined, at);
          return false;
        }) : files;
        const blocks = (await Promise.all(now.map(imageFromFile))).filter((b): b is Block => b !== undefined);
        return blocks.length > 0 ? (requireAlt ? flagMissingAlt(blocks) : blocks) : undefined;
      });
      return stopFollowing;
    },
  };
}
