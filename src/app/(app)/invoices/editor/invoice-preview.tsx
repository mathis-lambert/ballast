"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { invoiceFontCss } from "@/core/document/fonts";
import { renderInvoiceHtml } from "@/core/document/render-html";
import type { InvoiceDocument } from "@/core/document/types";
import { useI18n } from "@/i18n/client";

const A4_WIDTH = 794; // 210mm at 96 dpi
const A4_HEIGHT = 1123;

let logoPromise: Promise<string | null> | null = null;
function loadLogo(): Promise<string | null> {
  logoPromise ??= fetch("/files/logo")
    .then((r) => (r.ok ? r.blob() : null))
    .then(
      (blob) =>
        blob &&
        new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.readAsDataURL(blob);
        }),
    )
    .catch(() => null);
  return logoPromise;
}

/**
 * Live preview: the exact HTML the PDF is printed from, in a sandboxed iframe (no scripts),
 * scaled to the column width. Page breaks only exist in the PDF.
 */
export function InvoicePreview({ doc, draft }: { doc: InvoiceDocument; draft: boolean }) {
  const { t } = useI18n();
  const container = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [scale, setScale] = useState(0.6);
  const [height, setHeight] = useState(A4_HEIGHT);
  const [logo, setLogo] = useState<string | null>(null);

  useEffect(() => {
    loadLogo().then(setLogo);
  }, []);

  useLayoutEffect(() => {
    const el = container.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setScale(Math.min(1, (entry?.contentRect.width ?? A4_WIDTH) / A4_WIDTH)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const html = useMemo(
    () => renderInvoiceHtml(doc, { fontCss: invoiceFontCss((f) => `/fonts/${f}`), logoDataUri: logo, draft, screen: true }),
    [doc, logo, draft],
  );

  // Debounce writes so typing stays smooth on long invoices.
  const [debounced, setDebounced] = useState(html);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(html), 120);
    return () => clearTimeout(timer);
  }, [html]);

  return (
    <div ref={container} className="w-full">
      <div
        className="overflow-hidden rounded-md bg-white shadow-[0_1px_2px_rgb(0_0_0/0.06),0_8px_24px_-6px_rgb(0_0_0/0.12),0_0_0_1px_rgb(0_0_0/0.05)]"
        style={{ height: Math.max(A4_HEIGHT, height) * scale }}
      >
        <iframe
          ref={frame}
          title={t("invoices-preview-title")}
          sandbox="allow-same-origin"
          srcDoc={debounced}
          onLoad={() => {
            const body = frame.current?.contentDocument?.body;
            if (body) setHeight(body.scrollHeight);
          }}
          style={{ width: A4_WIDTH, height: Math.max(A4_HEIGHT, height), transform: `scale(${scale})`, transformOrigin: "top left", border: 0 }}
        />
      </div>
    </div>
  );
}
