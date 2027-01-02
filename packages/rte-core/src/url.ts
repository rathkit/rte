// The address check every importer and the link commands share: an address is kept only when its scheme is allowed.

export const INVISIBLE = /[\u0000-\u0020\u007f-\u009f\u200b-\u200f\u2028\u2029\ufeff]/g;

/** Returns the address when its scheme is allowed, otherwise undefined. Obfuscation with spaces, tabs or entities does not help. */
export function safeUrl(raw: string | undefined, schemes: ReadonlySet<string>): string | undefined {
  if (raw === undefined) return undefined;
  // Browsers ignore control characters and spaces anywhere inside the scheme, so the check ignores them too.
  // The check is of the address as it is returned: trimmed, which also takes Unicode spaces off.
  const value = raw.trim();
  const probe = value.replace(INVISIBLE, "");
  // A backslash means a local or network path, which would leak the copier's folder names.
  if (probe === "" || probe.includes("\\")) return undefined;
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(probe);
  if (scheme && !schemes.has((scheme[1] as string).toLowerCase())) return undefined;
  return value;
}

/**
 * Whether a link's address would run as the page's own code. No setting allows one, so a link that came in with a document object, which no
 * importer has read, is written and drawn without its address. Other schemes are the site's choice (`linkSchemes`).
 */
export const runsCode = (href: string): boolean => /^(?:java|vb)script:/i.test(String(href).trim().replace(INVISIBLE, ""));
