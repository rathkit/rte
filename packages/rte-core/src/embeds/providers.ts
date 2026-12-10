// Providers: which hosts an embed may come from, and how an address a person pastes (a watch link) becomes the address of the player.
// None is on unless a host passes it to `embeds({ providers })`. A provider list does not replace the page's own `frame-src` policy.

/** A provider of embedded content: which hosts it covers and how a page address becomes the player's. */
export interface EmbedProvider {
  /** For the person: shown on the card. */
  readonly name: string;
  /** Host names it covers, lowercase. A host matches itself and its subdomains, never a name that only ends the same way. */
  readonly hosts: readonly string[];
  /** Turns an address (a page a person pastes, or the player's own) into the address of the player, or undefined to refuse it. Default: the address as it is. */
  readonly fromUrl?: (url: URL) => string | undefined;
}

/** The address as the browser reads it when it is `https` with no user name, no password and no port, otherwise undefined (the core checks the same, again, on every path). */
const httpsAddress = (value: string | undefined): string | undefined => {
  try {
    const url = new URL(value ?? "");
    return url.protocol === "https:" && !url.username && !url.password && !url.port && url.hostname ? url.href : undefined;
  } catch {
    return undefined;
  }
};

/** The host of an address as it is compared: lowercase, without the dot that may end it. */
const hostOf = (url: URL): string => url.hostname.replace(/\.$/, "");
const covers = (provider: EmbedProvider, host: string): boolean => provider.hosts.some((h) => host === h || host.endsWith(`.${h}`));

/**
 * The player address for an address, if a provider covers it: https only, no user name, no port, and the result is again an https
 * address of a host the same provider covers. Undefined for anything else.
 */
export function approveEmbed(providers: readonly EmbedProvider[], value: string): { readonly src: string; readonly provider: EmbedProvider } | undefined {
  const text = httpsAddress(value.trim());
  if (!text) return undefined;
  const url = new URL(text);
  for (const provider of providers) {
    if (!covers(provider, hostOf(url))) continue;
    const src = httpsAddress(provider.fromUrl ? provider.fromUrl(url) : text);
    if (src && covers(provider, hostOf(new URL(src)))) return { src, provider };
  }
  return undefined;
}

// ---- presets: a host passes the ones it wants -------------------------------------------------------------------

const VIDEO_ID = /^[\w-]{11}$/;

/** Videos on `youtube.com` and `youtu.be`, played from `youtube-nocookie.com`. The page's `frame-src` needs `https://www.youtube-nocookie.com`. */
export const youtube: EmbedProvider = {
  name: "YouTube",
  hosts: ["youtube.com", "youtu.be", "youtube-nocookie.com"],
  fromUrl: (url) => {
    const host = hostOf(url);
    const parts = url.pathname.split("/").filter(Boolean);
    const id = host === "youtu.be" ? parts[0] : parts[0] === "embed" || parts[0] === "shorts" ? parts[1] : parts[0] === "watch" ? (url.searchParams.get("v") ?? undefined) : undefined;
    return id !== undefined && VIDEO_ID.test(id) && parts.length <= 2 ? `https://www.youtube-nocookie.com/embed/${id}` : undefined;
  },
};

/** Videos on `vimeo.com`, played from `player.vimeo.com`. The page's `frame-src` needs `https://player.vimeo.com`. */
export const vimeo: EmbedProvider = {
  name: "Vimeo",
  hosts: ["vimeo.com"],
  fromUrl: (url) => {
    const parts = url.pathname.split("/").filter(Boolean);
    const id = hostOf(url) === "player.vimeo.com" ? (parts[0] === "video" ? parts[1] : undefined) : parts[0];
    return id !== undefined && /^\d{1,12}$/.test(id) && parts.length <= 2 ? `https://player.vimeo.com/video/${id}` : undefined;
  },
};

/** Maps from the embed address of `openstreetmap.org` (its "Share" panel gives it). The page's `frame-src` needs `https://www.openstreetmap.org`. */
export const openStreetMap: EmbedProvider = {
  name: "OpenStreetMap",
  hosts: ["openstreetmap.org"],
  fromUrl: (url) => (url.pathname === "/export/embed.html" && url.searchParams.has("bbox") ? url.href : undefined),
};
