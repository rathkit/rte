// The image policy: how pasted and dropped images get into a document without making it huge or unsafe. Raster images are
// uploaded through a function the host provides, or embedded when small enough; larger ones are left out and reported. The
// bytes of a file must match the type it claims. (SVG is cleaned by the svg plugin, if the editor has it.)
import { encodeBase64 } from "../base64.ts";
import { checkImageSrc } from "../import.ts";
import type { Block, Inline } from "../model.ts";
import type { FileLike, Plugin } from "../plugin.ts";
import { collectImages, isDataImage, mapImages, readDataImage, rewriteImages } from "./images.ts";

export interface ImagesOptions {
  /**
   * Stores an image on the host's own server and returns its address. When set, pasted and dropped raster images are uploaded
   * instead of being embedded in the document, so documents stay small. Nothing is sent anywhere without it.
   */
  readonly uploadImage?: (file: Blob, info: { readonly name: string; readonly type: string; readonly size: number }) => Promise<string>;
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
  const upload = options.uploadImage;
  const rejected = options.onImageRejected;
  const requireAlt = options.requireAlt === true;
  const PROBLEMS = { "item.image.alt-needed": "Describe the image, or tick Decorative image.", "item.image-properties.alt-needed": "Describe the image, or tick Decorative image." } as const;

  return {
    id: "rathkit.images",
    api: "1",
    setup(host) {
      if (options.lazyImages || options.fluidImages) host.exportOptions({ ...(options.lazyImages ? { lazyImages: true } : {}), ...(options.fluidImages ? { fluidImages: true } : {}) });
      const sanitizeSvg = (): ((dataUrl: string) => string | undefined) | undefined => host.editor.importOptions.sanitizeSvg;
      const reject = (reason: "too-large" | "unsupported" | "upload-failed", type: string, size: number): undefined => {
        rejected?.({ reason, type, size });
        return undefined;
      };

      /** Uploads a file or embedded image and returns its address, checked, or undefined (and reports why). */
      const uploadAddress = async (file: Blob): Promise<string | undefined> => {
        try {
          const url = await upload?.(file, { name: (file as { name?: string }).name ?? "image", type: file.type, size: file.size });
          const checked = url ? checkImageSrc(url) : undefined;
          return checked ?? reject("unsupported", file.type, file.size);
        } catch (error) {
          host.editor.report({ code: "upload-failed", message: `Uploading an image failed: ${error instanceof Error ? error.message : String(error)}`, error });
          return reject("upload-failed", file.type, file.size);
        }
      };

      // Pasted content: images that arrive inside it as data addresses are uploaded, or left out when too big to embed.
      host.pasteTransform((blocks) => {
        const embedded = collectImages(blocks).filter((image) => isDataImage(image) && !/^data:image\/svg/i.test(image.src));
        if (embedded.length === 0) return blocks;
        if (upload) {
          return rewriteImages(blocks, async (image) => {
            const info = readDataImage(image.src);
            if (!info) return image;
            const src = await uploadAddress(new Blob([info.bytes as never], { type: info.type }));
            return src ? { ...image, src } : undefined;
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
          const src = await uploadAddress(file as unknown as Blob);
          return src ? { type: "p", content: [{ type: "image", src }] } : undefined;
        }
        if (file.size > maxInline) return reject("too-large", file.type, file.size);
        const src = checkImageSrc(`data:${file.type};base64,${encodeBase64(new Uint8Array(await file.arrayBuffer()))}`);
        return src ? { type: "p", content: [{ type: "image", src }] } : reject("unsupported", file.type, file.size);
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
          const { ops } = host;
          return ctx.apply("image", (doc, sel) => {
            if (ops.kindAt(doc, ops.isCollapsed(sel) ? sel.focus.path : sel.anchor.path) === "pre") return { doc, selection: sel };
            const cleared = ops.deleteSelection(doc, sel);
            const pos = cleared.selection.anchor;
            if (ops.kindAt(cleared.doc, pos.path) === "pre") return { doc, selection: sel };
            const content = ops.getContent(cleared.doc, pos.path);
            const next = ops.normalizeInline([...ops.sliceInline(content, 0, pos.offset), image, ...ops.sliceInline(content, pos.offset)]);
            return { doc: ops.setContent(cleared.doc, pos.path, next), selection: ops.caret({ path: pos.path, offset: pos.offset + 1 }) };
          });
        },
        state: (snap) => ({ enabled: host.ops.kindAt(snap.doc, snap.selection.focus.path) !== "pre" }),
      });
      // Changing the image that is selected: its description, and its size (a drag on its corner runs this with a width).
      type Update = { readonly alt?: string | null; readonly decorative?: boolean; readonly width?: number | string | null; readonly height?: number | string | null; readonly align?: string | null; readonly caption?: string | null; readonly path?: readonly number[]; readonly offset?: number };
      /** A size in pixels from a number or text like "300" or "300px": a whole number from 1 to 10000, else undefined; null and "" clear it. */
      const sizeOf = (value: number | string | null | undefined): number | null | undefined => {
        if (value === null || value === "") return null;
        const n = typeof value === "number" ? value : /^\d{1,5}(px)?$/.test(String(value).trim()) ? Number.parseInt(String(value), 10) : Number.NaN;
        return Number.isInteger(n) && n >= 1 && n <= 10000 ? n : undefined;
      };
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
      host.fileHandler(async (files) => {
        const blocks = (await Promise.all(files.map(imageFromFile))).filter((b): b is Block => b !== undefined);
        return blocks.length > 0 ? (requireAlt ? flagMissingAlt(blocks) : blocks) : undefined;
      });
    },
  };
}
