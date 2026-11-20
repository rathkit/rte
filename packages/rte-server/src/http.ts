// The small part of node:http this package uses, written as its own types so the published declarations need no Node types.
// An `http.IncomingMessage` and an `http.ServerResponse` fit them as they are.

/** The request a handler reads: an `http.IncomingMessage` fits. */
export interface RequestLike extends AsyncIterable<Uint8Array | string> {
  readonly method?: string | undefined;
  readonly url?: string | undefined;
  readonly headers: Readonly<Record<string, string | readonly string[] | undefined>>;
  /** The connection; its `remoteAddress` is the default key of `createRateLimiter`. */
  readonly socket?: { readonly remoteAddress?: string | undefined } | undefined;
  /** Stops reading the request (an `http.IncomingMessage` has it). */
  destroy?(error?: Error): unknown;
}

/** The response a handler writes: an `http.ServerResponse` fits. */
export interface ResponseLike {
  statusCode: number;
  readonly headersSent?: boolean;
  setHeader(name: string, value: string | number | readonly string[]): unknown;
  end(chunk?: Uint8Array | string): unknown;
}

/** The error codes in a JSON error body (`{ "error": { "code", "message" } }`). docs/SERVER.md lists when each is sent. */
export type ServerErrorCode =
  | "bad-request"
  | "unauthorized"
  | "origin-not-allowed"
  | "not-found"
  | "method-not-allowed"
  | "too-large"
  | "unsupported"
  | "rate-limited"
  | "storage-failed"
  | "server-error";

/** An error with a code and the HTTP status it is sent with. */
export class ServerError extends Error {
  /** The HTTP status. */
  readonly status: number;
  /** The code in the JSON body. */
  readonly code: ServerErrorCode;
  constructor(status: number, code: ServerErrorCode, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const header = (req: RequestLike, name: string): string | undefined => {
  const value = req.headers[name];
  return Array.isArray(value) ? value[0] : (value as string | undefined);
};

export function sendJson(res: ResponseLike, status: number, body: unknown): void {
  const text = JSON.stringify(body);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Content-Length", Buffer.byteLength(text));
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.end(text);
}

export function sendError(res: ResponseLike, error: ServerError): void {
  sendJson(res, error.status, { error: { code: error.code, message: error.message } });
}

/**
 * Reads the whole body, refusing it before reading when `Content-Length` is over the limit, and stopping as soon as the bytes
 * read go over it (a body sent in chunks, or one longer than it said).
 */
export async function readBody(req: RequestLike, max: number): Promise<Uint8Array> {
  const declared = header(req, "content-length");
  if (declared !== undefined) {
    if (!/^\d+$/.test(declared)) throw new ServerError(400, "bad-request", "Content-Length is not a number.");
    if (Number(declared) > max) throw new ServerError(413, "too-large", `The body is over the limit of ${max} bytes.`);
  }
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of req) {
    const bytes = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
    size += bytes.length;
    if (size > max) {
      req.destroy?.();
      throw new ServerError(413, "too-large", `The body is over the limit of ${max} bytes.`);
    }
    chunks.push(bytes);
  }
  return Buffer.concat(chunks, size);
}
