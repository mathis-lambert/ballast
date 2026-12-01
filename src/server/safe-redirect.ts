/**
 * Post-login destinations: only same-origin relative paths. Parsing with URL (rather than a regex)
 * catches tricks like "/\t/evil.com" or "/\\evil.com" that browsers normalise into another host.
 */
export function safeNext(value: unknown): string | null {
  if (typeof value !== "string" || !value.startsWith("/") || value.length > 2000) return null;
  if (/[\s\\]/.test(value) || value.startsWith("//")) return null;
  try {
    const base = "https://app.invalid";
    const url = new URL(value, base);
    if (url.origin !== base) return null;
    return `${url.pathname}${url.search}`;
  } catch {
    return null;
  }
}
