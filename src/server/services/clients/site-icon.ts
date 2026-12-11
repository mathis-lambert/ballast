/**
 * A client's logo from its website: the largest icon the home page declares, else /favicon.ico.
 * Fetched once, server-side, when the website is saved, and stored like an upload: pages never
 * load anything from the client's site, and no third-party icon service sees the address.
 *
 * Only public https addresses are fetched. The address checked is the address connected to (the
 * lookup is pinned per request), redirects are re-checked, and every read is capped in time and size.
 */
import "server-only";
import { lookup } from "node:dns/promises";
import https from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { imageType } from "../../storage";

const TIMEOUT_MS = 4000;
const MAX_BYTES = 512 * 1024;
const MAX_REDIRECTS = 3;

const blocked = new BlockList();
for (const [net, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) blocked.addSubnet(net, prefix, "ipv4");
for (const [net, prefix] of [["::", 128], ["::1", 128], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8], ["64:ff9b::", 96]] as const) blocked.addSubnet(net, prefix, "ipv6");

/** Whether an address is on the public internet (IPv4-mapped IPv6 is judged as IPv4). */
export function isPublicAddress(address: string): boolean {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address)?.[1];
  if (mapped) return isPublicAddress(mapped);
  const family = isIP(address);
  if (family === 0) return false;
  return !blocked.check(address, family === 4 ? "ipv4" : "ipv6");
}

/** Resolves like the system, then refuses unless every address is public. */
const publicLookup: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { all: true })
    .then((list) => {
      if (list.length === 0 || !list.every((a) => isPublicAddress(a.address))) throw Object.assign(new Error("Not a public address"), { code: "ENOTFOUND" });
      if (options.all) (callback as (e: null, a: typeof list) => void)(null, list);
      else callback(null, list[0]!.address, list[0]!.family);
    })
    .catch((error: NodeJS.ErrnoException) => callback(error, "", 0));
};

/**
 * GETs a public https URL. `partial`: past the size cap, keep the start instead of failing (a page's
 * icons are declared in its head).
 */
async function get(url: URL, accept: string, partial = false, redirects = MAX_REDIRECTS): Promise<{ url: URL; type: string; body: Buffer }> {
  if (url.protocol !== "https:") throw new Error("https only");
  const response = await new Promise<{ status: number; location?: string; type: string; body: Buffer }>((resolve, reject) => {
    const request = https.get(url, { lookup: publicLookup, timeout: TIMEOUT_MS, headers: { accept, "user-agent": "Ballast (site icon)" } }, (res) => {
      const chunks: Buffer[] = [];
      let size = 0;
      const done = () => resolve({ status: res.statusCode ?? 0, location: res.headers.location, type: res.headers["content-type"] ?? "", body: Buffer.concat(chunks) });
      res.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size <= MAX_BYTES) return void chunks.push(chunk);
        if (!partial) return void request.destroy(new Error("Too large"));
        done();
        request.destroy();
      });
      res.on("end", done);
      res.on("error", reject);
    });
    request.on("timeout", () => request.destroy(new Error("Timed out")));
    request.on("error", reject);
  });
  if (response.status >= 300 && response.status < 400 && response.location) {
    if (redirects === 0) throw new Error("Too many redirects");
    return get(new URL(response.location, url), accept, partial, redirects - 1);
  }
  if (response.status !== 200) throw new Error(`HTTP ${response.status}`);
  return { url, type: response.type, body: response.body };
}

/** Icons a page declares, largest first: apple-touch-icon and sized icons beat a bare favicon. */
export function declaredIcons(html: string, base: URL): URL[] {
  const found: { url: URL; size: number }[] = [];
  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    const attr = (name: string) => new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(tag)?.slice(1).find((v) => v !== undefined);
    const rel = (attr("rel") ?? "").toLowerCase().split(/\s+/);
    const href = attr("href")?.replace(/&amp;/g, "&");
    if (!href || !(rel.includes("icon") || rel.includes("apple-touch-icon"))) continue;
    let url: URL;
    try {
      url = new URL(href, base);
    } catch {
      continue;
    }
    if (url.protocol !== "https:") continue;
    const sizes = attr("sizes") ?? "";
    const size = /svg/i.test(attr("type") ?? "") || /\.svg$/i.test(url.pathname) ? 256 : rel.includes("apple-touch-icon") ? Math.max(180, parseInt(sizes) || 0) : parseInt(sizes) || 16;
    found.push({ url, size });
  }
  return found.sort((a, b) => b.size - a.size).map((f) => f.url);
}

/** The site's icon, ready to store, or null when there is none worth keeping (or the site is unreachable). */
export async function fetchSiteIcon(website: string): Promise<{ data: Uint8Array; contentType: string; filename: string } | null> {
  const site = new URL(website);
  const candidates: URL[] = [];
  try {
    const page = await get(site, "text/html", true);
    if (/html/i.test(page.type)) candidates.push(...declaredIcons(page.body.toString("utf8"), page.url));
  } catch {
    // No page: the conventional favicon may still exist.
  }
  candidates.push(new URL("/favicon.ico", site.origin));
  const seen = new Set<string>();
  for (const url of candidates.filter((u) => !seen.has(u.href) && seen.add(u.href)).slice(0, 4)) {
    try {
      const { body } = await get(url, "image/*");
      if (body.length === 0) continue;
      const data = new Uint8Array(body);
      return { data, contentType: imageType(data, "client_logo"), filename: `${site.hostname}-icon` };
    } catch {
      // Next candidate.
    }
  }
  return null;
}
