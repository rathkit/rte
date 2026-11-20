// The link checker: asks whether an address answers, without letting a link reach the server's own network.
//  - Only http and https, no user name or password in the address, only the allowed ports.
//  - Every host name is resolved first and every address it resolves to must be public (addresses.ts); the connection is then
//    made to exactly those addresses, so a name that resolves differently a second time cannot slip through.
//  - Redirects are followed by hand, at most `maxRedirects`, and every hop is checked the same way.
//  - One deadline covers the whole check. Response headers are capped at 16 KB and no response body is ever read.
import { lookup as dnsLookup } from "node:dns/promises";
import { request as httpRequest, type ClientRequest, type IncomingMessage } from "node:http";
import { request as httpsRequest } from "node:https";
import { isIP } from "node:net";
import { isPublicAddress } from "./addresses.ts";

/** A resolved address. `family` is 4 or 6. */
export interface ResolvedAddress {
  readonly address: string;
  readonly family: number;
}

/** Options for `checkLink`. */
export interface LinkCheckOptions {
  /** The whole check, redirects included, in milliseconds. Default 5000. */
  readonly timeoutMs?: number;
  /** Redirects followed before giving up. Default 5. */
  readonly maxRedirects?: number;
  /** Ports a link may use. Default 80, 443, 8080 and 8443. */
  readonly ports?: readonly number[];
  /** Longest address checked, in characters. Default 2048. */
  readonly maxUrlLength?: number;
  /** The User-Agent sent. Default `rte-server-link-check`. */
  readonly userAgent?: string;
  /** Resolves a host name to its addresses. Default: the system resolver (`dns.lookup` with `all`). */
  readonly resolve?: (hostname: string) => Promise<readonly ResolvedAddress[]>;
  /**
   * Whether an address may be connected to. Default `isPublicAddress`. Replace it only to allow more in a test or for a known
   * internal host, never to allow everything.
   */
  readonly isAllowedAddress?: (address: string) => boolean;
}

/** Why a check ended as it did. */
export type LinkCheckReason = "ok" | "http-error" | "invalid-url" | "blocked" | "timeout" | "too-many-redirects" | "unreachable";

/** The result of `checkLink`. */
export interface LinkCheckResult {
  /** The address that was asked about. */
  readonly url: string;
  /** True when the last answer was a 2xx status. */
  readonly ok: boolean;
  /** The last HTTP status, or null when there was no answer. */
  readonly status: number | null;
  /** The address of the last answer (after redirects), or null when there was none. */
  readonly finalUrl: string | null;
  /** Redirects followed. */
  readonly redirects: number;
  readonly reason: LinkCheckReason;
}

class Stop extends Error {
  readonly reason: LinkCheckReason;
  constructor(reason: LinkCheckReason, message: string) {
    super(message);
    this.reason = reason;
  }
}

const systemResolve = async (hostname: string): Promise<readonly ResolvedAddress[]> => dnsLookup(hostname, { all: true, verbatim: true });

/** Checks a URL against the scheme, credentials and port rules; returns the parsed URL or throws `Stop`. */
function parse(raw: string, base: string | undefined, options: LinkCheckOptions): URL {
  if (raw.length > (options.maxUrlLength ?? 2048)) throw new Stop("invalid-url", "The address is too long.");
  let url: URL;
  try {
    url = new URL(raw, base);
  } catch {
    throw new Stop("invalid-url", "The address cannot be read.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Stop("invalid-url", "Only http and https addresses are checked.");
  if (url.username || url.password) throw new Stop("invalid-url", "An address with a user name or password is not checked.");
  const port = url.port ? Number(url.port) : url.protocol === "https:" ? 443 : 80;
  if (!(options.ports ?? [80, 443, 8080, 8443]).includes(port)) throw new Stop("blocked", `Port ${port} is not allowed.`);
  return url;
}

/** The addresses a hop may connect to, all of them allowed, or throws `Stop`. */
async function addressesFor(url: URL, options: LinkCheckOptions, deadline: Promise<never>): Promise<readonly ResolvedAddress[]> {
  const allowed = options.isAllowedAddress ?? isPublicAddress;
  const host = url.hostname.startsWith("[") ? url.hostname.slice(1, -1) : url.hostname;
  const family = isIP(host);
  if (family !== 0) {
    if (!allowed(host)) throw new Stop("blocked", "The address is not a public one.");
    return [{ address: host, family }];
  }
  let found: readonly ResolvedAddress[];
  try {
    found = await Promise.race([(options.resolve ?? systemResolve)(host), deadline]);
  } catch (error) {
    if (error instanceof Stop) throw error;
    throw new Stop("unreachable", "The host name does not resolve.");
  }
  if (found.length === 0) throw new Stop("unreachable", "The host name does not resolve.");
  // Every address must be allowed: a name that mixes a public and a private address is refused whole.
  if (!found.every((a) => allowed(a.address))) throw new Stop("blocked", "The host name resolves to an address that is not a public one.");
  return found;
}

/** One request; resolves with the status and the Location header, never reading the body. */
function ask(url: URL, method: "HEAD" | "GET", addresses: readonly ResolvedAddress[], options: LinkCheckOptions, deadline: Promise<never>): Promise<{ status: number; location: string | undefined }> {
  const host = url.hostname.startsWith("[") ? url.hostname.slice(1, -1) : url.hostname;
  const pinned = (_name: string, opts: { all?: boolean }, callback: (...args: unknown[]) => void): void => {
    if (opts.all) callback(null, addresses.map((a) => ({ address: a.address, family: a.family })));
    else callback(null, (addresses[0] as ResolvedAddress).address, (addresses[0] as ResolvedAddress).family);
  };
  const send = url.protocol === "https:" ? httpsRequest : httpRequest;
  return new Promise((resolve, reject) => {
    let req: ClientRequest | undefined;
    deadline.catch((error: unknown) => { req?.destroy(error as Error); reject(error); });
    req = send({
      protocol: url.protocol,
      host,
      port: url.port || undefined,
      path: `${url.pathname}${url.search}`,
      method,
      lookup: pinned as never,
      agent: false,
      maxHeaderSize: 16 * 1024,
      headers: { "User-Agent": options.userAgent ?? "rte-server-link-check", Accept: "*/*" },
      ...(url.protocol === "https:" && isIP(host) === 0 ? { servername: host } : {}),
    }, (res: IncomingMessage) => {
      const location = res.headers.location;
      resolve({ status: res.statusCode ?? 0, location });
      res.destroy();
      req?.destroy();
    });
    req.on("error", (error) => reject(error instanceof Stop ? error : new Stop("unreachable", "The host did not answer.")));
    req.end();
  });
}

/**
 * Checks whether a link answers. It never throws: everything that goes wrong is a `reason` in the result. Only public addresses
 * are connected to (see `isPublicAddress`), redirects are followed by hand and checked hop by hop, a HEAD that is refused is tried
 * again as a GET, and no response body is read.
 */
export async function checkLink(raw: string, options: LinkCheckOptions = {}): Promise<LinkCheckResult> {
  const timeoutMs = options.timeoutMs ?? 5000;
  const maxRedirects = options.maxRedirects ?? 5;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Stop("timeout", "The check took too long.")), timeoutMs);
  });
  deadline.catch(() => undefined);
  let redirects = 0;
  let last: { status: number; url: string } | undefined;
  try {
    let url = parse(raw, undefined, options);
    for (;;) {
      const addresses = await addressesFor(url, options, deadline);
      let answer = await ask(url, "HEAD", addresses, options, deadline);
      if (answer.status === 405 || answer.status === 501) answer = await ask(url, "GET", addresses, options, deadline);
      last = { status: answer.status, url: url.href };
      if (answer.status >= 300 && answer.status < 400 && answer.location !== undefined) {
        if (redirects >= maxRedirects) return result(raw, last, redirects, "too-many-redirects");
        redirects++;
        url = parse(answer.location, url.href, options);
        continue;
      }
      return result(raw, last, redirects, answer.status >= 200 && answer.status < 300 ? "ok" : "http-error");
    }
  } catch (error) {
    const reason = error instanceof Stop ? error.reason : "unreachable";
    return { url: raw, ok: false, status: null, finalUrl: null, redirects, reason };
  } finally {
    clearTimeout(timer);
  }
}

const result = (url: string, last: { status: number; url: string }, redirects: number, reason: LinkCheckReason): LinkCheckResult =>
  ({ url, ok: reason === "ok", status: last.status, finalUrl: last.url, redirects, reason });
