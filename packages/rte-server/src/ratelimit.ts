// A simple rate limit for the `rateLimit` hook: a fixed window per key, kept in memory. It is for one process; a host with several
// processes or machines supplies its own hook backed by shared storage.
import type { RequestLike } from "./http.ts";
import type { ServerAction } from "./server.ts";

/** Options for `createRateLimiter`. */
export interface RateLimiterOptions {
  /** Requests allowed per key in each window. */
  readonly limit: number;
  /** The window, in milliseconds. Default 60,000. */
  readonly windowMs?: number;
  /**
   * The key a request is counted under. Default the connection's remote address with the action. Behind a reverse proxy that
   * address is the proxy's: give a key from the header the proxy sets, or from the signed-in user.
   */
  readonly key?: (req: RequestLike, action: ServerAction) => string;
  /** The clock, in milliseconds. Default `Date.now`. */
  readonly now?: () => number;
}

/** A `rateLimit` hook that allows `limit` requests per key in each window, counted in memory. */
export function createRateLimiter(options: RateLimiterOptions): (req: RequestLike, action: ServerAction) => boolean {
  const windowMs = options.windowMs ?? 60_000;
  const now = options.now ?? Date.now;
  const key = options.key ?? ((req: RequestLike, action: ServerAction) => `${req.socket?.remoteAddress ?? "?"} ${action}`);
  let windowStart = now();
  let counts = new Map<string, number>();
  return (req, action) => {
    const t = now();
    if (t - windowStart >= windowMs) {
      windowStart = t;
      counts = new Map();
    }
    const k = key(req, action);
    const n = (counts.get(k) ?? 0) + 1;
    counts.set(k, n);
    return n <= options.limit;
  };
}
