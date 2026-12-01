/**
 * PDF rendering with headless Chromium (playwright-core). The same HTML as the live preview is
 * printed to an A4 PDF with real, selectable text. One browser is kept warm and closed when idle.
 */
import "server-only";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Browser } from "playwright-core";
import { invoiceFontCss } from "@/core/document/fonts";
import { renderInvoiceHtml, renderPdfFooter } from "@/core/document/render-html";
import type { InvoiceDocument } from "@/core/document/types";
import { env } from "./env";

const CANDIDATES = [
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/usr/bin/google-chrome",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
];

/** The Chromium or Chrome binary: CHROMIUM_PATH, else the first one installed. */
export function chromiumPath(): string {
  const configured = env().CHROMIUM_PATH;
  if (configured) return configured;
  const found = CANDIDATES.find((p) => existsSync(p));
  if (!found) throw new Error("No Chromium found. Install Chromium or set CHROMIUM_PATH.");
  return found;
}

const state = globalThis as unknown as { __ballastBrowser?: Promise<Browser>; __ballastBrowserTimer?: NodeJS.Timeout };

/** A headless Chromium with the flags every render here uses (PDFs, the brand icons script). */
export async function launchChromium(): Promise<Browser> {
  const { chromium } = await import("playwright-core");
  return chromium.launch({
    executablePath: chromiumPath(),
    headless: true,
    args: [
      "--mute-audio",
      "--disable-gpu",
      "--no-first-run",
      "--disable-dev-shm-usage",
      "--font-render-hinting=none",
      // Containers usually lack the user namespaces Chromium's sandbox needs. Pages rendered
      // here are our own escaped HTML, with JavaScript disabled and all network blocked.
      ...(process.env.CHROMIUM_NO_SANDBOX === "true" ? ["--no-sandbox"] : []),
    ],
  });
}

async function browser(): Promise<Browser> {
  if (!state.__ballastBrowser) {
    state.__ballastBrowser = launchChromium()
      .then((b) => {
        b.on("disconnected", () => {
          state.__ballastBrowser = undefined;
        });
        return b;
      })
      .catch((error) => {
        state.__ballastBrowser = undefined;
        throw error;
      });
  }
  clearTimeout(state.__ballastBrowserTimer);
  state.__ballastBrowserTimer = setTimeout(async () => {
    const b = await state.__ballastBrowser?.catch(() => undefined);
    state.__ballastBrowser = undefined;
    await b?.close().catch(() => {});
  }, 60_000);
  state.__ballastBrowserTimer.unref?.();
  return state.__ballastBrowser;
}

let fontCssCache: string | undefined;
async function embeddedFontCss(): Promise<string> {
  if (!fontCssCache) {
    const dir = path.join(process.cwd(), "public", "fonts");
    const data = new Map<string, string>();
    for (const file of ["inter-latin.woff2", "inter-latin-ext.woff2"]) {
      data.set(file, (await readFile(path.join(dir, file))).toString("base64"));
    }
    fontCssCache = invoiceFontCss((file) => `data:font/woff2;base64,${data.get(file)}`);
  }
  return fontCssCache;
}

export async function renderInvoicePdf(
  doc: InvoiceDocument,
  options: { logoDataUri?: string | null; draft?: boolean } = {},
): Promise<Uint8Array> {
  const fontCss = await embeddedFontCss();
  const html = renderInvoiceHtml(doc, {
    fontCss,
    logoDataUri: options.logoDataUri,
    draft: options.draft,
  });
  const b = await browser();
  const context = await b.newContext({ javaScriptEnabled: false, offline: true });
  try {
    const page = await context.newPage();
    // Belt and braces: the document is self-contained; block any network request.
    await page.route("**/*", (route) => route.abort());
    await page.setContent(html, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready).catch(() => {});
    const pdf = await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
      displayHeaderFooter: true,
      headerTemplate: "<div></div>",
      footerTemplate: renderPdfFooter(doc, fontCss),
      tagged: true,
      outline: false,
    });
    return pdf;
  } finally {
    await context.close();
  }
}
