// The request handler: the upload and link-check contract of docs/SERVER.md on node:http. It is a function of a request and a
// response, so it fits `http.createServer(handler)` and any server that hands over node:http objects.
import { header, readBody, sendError, sendJson, ServerError, type RequestLike, type ResponseLike } from "./http.ts";
import { checkLink, type LinkCheckOptions } from "./links.ts";
import { sniffImageType, RASTER_TYPES } from "./sniff.ts";
import { isUploadKey, joinUrl, newUploadKey, withoutEndSlashes, type UploadStorage } from "./storage.ts";

/** What a request asks to do, as the hooks are told. */
export type ServerAction = "upload" | "read" | "link-check";

/** Options for `createRequestHandler`. */
export interface ServerOptions {
  /** Where uploads are kept. Without it the upload and read routes answer 404. */
  readonly storage?: UploadStorage;
  /** Prefix of every route, such as `/api/rte`. Default none. */
  readonly basePath?: string;
  /** Largest raster upload in bytes. Default 20,000,000, the editor's own `maxImageFileBytes`. */
  readonly maxUploadBytes?: number;
  /** Raster types accepted. Default all of `RASTER_TYPES`. */
  readonly imageTypes?: readonly string[];
  /**
   * The SVG cleaner (`sanitizeSvg` from `@rathkit/rte-core/svg`). SVG uploads are refused without it; with it, the cleaned copy
   * is what is stored, and SVG that cannot be cleaned is refused. SVG over 256 KB is refused before it is read.
   */
  readonly sanitizeSvg?: (source: string) => string | undefined;
  /** The address an upload is served from, given its key. Default `<basePath>/uploads/<key>`, served by this handler. */
  readonly publicUrl?: (key: string) => string;
  /** Serve stored uploads at `GET <basePath>/uploads/<key>`. Default true; turn it off when another server serves them. */
  readonly serveUploads?: boolean;
  /** Turns the link-check route on, with these options. Default off: the route answers 404. */
  readonly linkCheck?: LinkCheckOptions | boolean;
  /**
   * Called before every action; false answers 401 `unauthorized`. The host checks its own session or token here. Without it every
   * request is allowed, which is only right on a server that is not reachable by anyone else.
   */
  readonly authorize?: (req: RequestLike, action: ServerAction) => boolean | Promise<boolean>;
  /** Called after `authorize`; false answers 429 `rate-limited`. See `createRateLimiter` for a simple one. */
  readonly rateLimit?: (req: RequestLike, action: ServerAction) => boolean | Promise<boolean>;
  /**
   * Origins allowed to call from another site. Without it, a request whose `Origin` is not the server's own `Host` is refused
   * with 403 `origin-not-allowed`, and no CORS headers are sent.
   */
  readonly cors?: {
    readonly origins: readonly string[] | ((origin: string) => boolean);
    /** Allow cookies and credentials. Default false. */
    readonly credentials?: boolean;
    /** Request headers a page may send besides `Content-Type`, such as `Authorization`. */
    readonly headers?: readonly string[];
  };
  /** Told about errors that answer 500, for the host's log. The answer itself never says more than `server-error`. */
  readonly onError?: (error: unknown) => void;
}

const SVG_MAX = 256 * 1024;
const LINK_BODY_MAX = 8 * 1024;

/** A handler for `http.createServer`: uploads, served uploads and link checks, as docs/SERVER.md describes. */
export function createRequestHandler(options: ServerOptions = {}): (req: RequestLike, res: ResponseLike) => Promise<void> {
  const base = withoutEndSlashes(options.basePath ?? "");
  const uploadsPath = `${base}/uploads`;
  const linkPath = `${base}/link-check`;
  const imageTypes = new Set((options.imageTypes ?? Object.keys(RASTER_TYPES)).filter((t) => t in RASTER_TYPES));
  const maxUpload = options.maxUploadBytes ?? 20_000_000;
  const publicUrl = options.publicUrl ?? ((key: string) => joinUrl(uploadsPath, key));
  const linkOptions = options.linkCheck === true ? {} : options.linkCheck || undefined;

  /** CORS: true when the request may go on. Sets the response headers for an allowed cross-site origin. */
  const origin = (req: RequestLike, res: ResponseLike): boolean => {
    const from = header(req, "origin");
    if (from === undefined) return true;
    const cors = options.cors;
    if (cors) {
      const allowed = typeof cors.origins === "function" ? cors.origins(from) : cors.origins.includes(from);
      if (allowed) {
        res.setHeader("Access-Control-Allow-Origin", from);
        res.setHeader("Vary", "Origin");
        if (cors.credentials) res.setHeader("Access-Control-Allow-Credentials", "true");
        return true;
      }
    }
    let host: string | undefined;
    try { host = new URL(from).host; } catch { host = undefined; }
    return host !== undefined && host === header(req, "host");
  };

  const gate = async (req: RequestLike, action: ServerAction): Promise<void> => {
    if (options.authorize && !(await options.authorize(req, action))) throw new ServerError(401, "unauthorized", "Not allowed.");
    if (options.rateLimit && !(await options.rateLimit(req, action))) throw new ServerError(429, "rate-limited", "Too many requests; try again later.");
  };

  const upload = async (req: RequestLike, res: ResponseLike, storage: UploadStorage): Promise<void> => {
    const declared = (header(req, "content-type") ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
    const declaredType = declared === "image/jpg" ? "image/jpeg" : declared;
    let type: string;
    let bytes: Uint8Array;
    if (declaredType === "image/svg+xml") {
      if (!options.sanitizeSvg) throw new ServerError(415, "unsupported", "SVG uploads are not accepted.");
      const raw = await readBody(req, SVG_MAX);
      if (raw.length === 0) throw new ServerError(400, "bad-request", "The body is empty.");
      let text: string;
      try { text = new TextDecoder("utf-8", { fatal: true }).decode(raw); } catch { throw new ServerError(415, "unsupported", "The SVG is not UTF-8 text."); }
      const clean = options.sanitizeSvg(text.replace(/^﻿/, ""));
      if (clean === undefined) throw new ServerError(415, "unsupported", "The SVG cannot be made safe.");
      type = declaredType;
      bytes = new TextEncoder().encode(clean);
    } else {
      if (!imageTypes.has(declaredType)) throw new ServerError(415, "unsupported", "The type is not an accepted image type.");
      bytes = await readBody(req, maxUpload);
      if (bytes.length === 0) throw new ServerError(400, "bad-request", "The body is empty.");
      const actual = sniffImageType(bytes);
      if (actual !== declaredType) throw new ServerError(415, "unsupported", "The bytes are not the type the request says.");
      type = actual;
    }
    const key = newUploadKey(type) as string;
    try {
      await storage.put(key, { bytes, type });
    } catch (error) {
      options.onError?.(error);
      throw new ServerError(500, "storage-failed", "The file could not be stored.");
    }
    sendJson(res, 201, { url: publicUrl(key), key, type, size: bytes.length });
  };

  const serve = async (res: ResponseLike, storage: UploadStorage, key: string, head: boolean): Promise<void> => {
    const file = isUploadKey(key) ? await storage.get(key) : undefined;
    if (!file) throw new ServerError(404, "not-found", "No such file.");
    res.statusCode = 200;
    res.setHeader("Content-Type", file.type);
    res.setHeader("Content-Length", file.bytes.length);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; sandbox");
    res.setHeader("Content-Disposition", `inline; filename="${key}"`);
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.end(head ? undefined : file.bytes);
  };

  const linkCheck = async (req: RequestLike, res: ResponseLike, linkOpts: LinkCheckOptions): Promise<void> => {
    const type = (header(req, "content-type") ?? "").split(";")[0]?.trim().toLowerCase();
    if (type !== "application/json") throw new ServerError(415, "unsupported", "Send the address as JSON: {\"url\": \"…\"}.");
    const body = await readBody(req, LINK_BODY_MAX);
    let url: unknown;
    try { url = (JSON.parse(new TextDecoder().decode(body)) as { url?: unknown } | null)?.url; } catch { url = undefined; }
    if (typeof url !== "string" || url === "") throw new ServerError(400, "bad-request", "Send the address as JSON: {\"url\": \"…\"}.");
    sendJson(res, 200, await checkLink(url, linkOpts));
  };

  return async (req, res) => {
    try {
      const method = (req.method ?? "GET").toUpperCase();
      const rawUrl = req.url ?? "/";
      const query = rawUrl.indexOf("?");
      const path = query >= 0 ? rawUrl.slice(0, query) : rawUrl;
      const storage = options.storage;
      let route: { action: ServerAction; methods: readonly string[]; key?: string } | undefined;
      if (storage && path === uploadsPath) route = { action: "upload", methods: ["POST"] };
      else if (storage && options.serveUploads !== false && path.startsWith(`${uploadsPath}/`)) route = { action: "read", methods: ["GET", "HEAD"], key: path.slice(uploadsPath.length + 1) };
      else if (linkOptions && path === linkPath) route = { action: "link-check", methods: ["POST"] };
      if (!route) throw new ServerError(404, "not-found", "No such route.");

      if (!origin(req, res)) throw new ServerError(403, "origin-not-allowed", "This origin may not call this server.");
      if (method === "OPTIONS" && header(req, "origin") !== undefined) {
        res.statusCode = 204;
        res.setHeader("Access-Control-Allow-Methods", route.methods.join(", "));
        res.setHeader("Access-Control-Allow-Headers", ["Content-Type", ...(options.cors?.headers ?? [])].join(", "));
        res.setHeader("Access-Control-Max-Age", "600");
        res.end();
        return;
      }
      if (!route.methods.includes(method)) {
        res.setHeader("Allow", route.methods.join(", "));
        throw new ServerError(405, "method-not-allowed", `Use ${route.methods.join(" or ")}.`);
      }
      await gate(req, route.action);
      if (route.action === "upload") await upload(req, res, storage as UploadStorage);
      else if (route.action === "read") await serve(res, storage as UploadStorage, route.key as string, method === "HEAD");
      else await linkCheck(req, res, linkOptions as LinkCheckOptions);
    } catch (error) {
      if (!(error instanceof ServerError)) options.onError?.(error);
      if (res.headersSent) { res.end(); return; }
      // A body that was refused part way through is not read further, so the connection cannot be kept.
      if (error instanceof ServerError && error.status === 413) res.setHeader("Connection", "close");
      sendError(res, error instanceof ServerError ? error : new ServerError(500, "server-error", "Something went wrong."));
    }
  };
}
