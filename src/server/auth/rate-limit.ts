/**
 * In-memory sliding-window limiter (single instance; a restart resets counters).
 *
 * Only keys that recorded an attempt are stored, and the store evicts its oldest keys instead
 * of clearing everything, so flooding it with new keys can't reset other counters.
 */
const attempts = new Map<string, number[]>();
const MAX_KEYS = 20_000;

export function rateLimited(key: string, limit = 8, windowMs = 15 * 60_000): boolean {
  const list = attempts.get(key);
  if (!list) return false;
  const now = Date.now();
  const recent = list.filter((t) => now - t < windowMs);
  if (recent.length === 0) attempts.delete(key);
  else attempts.set(key, recent);
  return recent.length >= limit;
}

export function recordAttempt(key: string): void {
  const list = attempts.get(key) ?? [];
  attempts.delete(key); // re-insert at the end: Map iteration order = least recently used first
  attempts.set(key, [...list.slice(-200), Date.now()]);
  while (attempts.size > MAX_KEYS) {
    const oldest = attempts.keys().next().value;
    if (oldest === undefined) break;
    attempts.delete(oldest);
  }
}

export function clearAttempts(key: string): void {
  attempts.delete(key);
}

/**
 * Client IP for throttling. Behind a reverse proxy, the client-supplied part of X-Forwarded-For
 * can't be trusted: take the entry added by our own proxy (TRUSTED_PROXY_HOPS from the right,
 * default 1). Prefer X-Real-IP when the proxy sets it. Direct connections share one bucket.
 */
export function clientIp(headers: Headers): string {
  const real = headers.get("x-real-ip")?.trim();
  if (real) return real;
  const hops = Math.max(1, Number(process.env.TRUSTED_PROXY_HOPS ?? "1") || 1);
  const chain = (headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return chain[chain.length - hops] ?? "direct";
}
