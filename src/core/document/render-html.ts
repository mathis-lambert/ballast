/**
 * Invoice HTML template. Pure function: used for the live preview in the browser and,
 * byte-for-byte, as the source of the PDF rendered by headless Chromium.
 *
 * Every interpolated value goes through `esc`. Never concatenate raw user text.
 */
import { countryName } from "../countries";
import { formatDate } from "../dates";
import { formatDecimal, formatMoney, formatQuantity } from "../money";
import { labels } from "./labels";
import type { InvoiceDocument } from "./types";

export function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function nl2br(text: string): string {
  return esc(text).replace(/\r?\n/g, "<br>");
}

export function formatIban(iban: string): string {
  return iban.replace(/\s/g, "").replace(/(.{4})/g, "$1 ").trim();
}

const SAFE_COLOR = /^#[0-9a-fA-F]{6}$/;
const SAFE_DATA_URI = /^data:image\/(png|jpeg|svg\+xml|webp);base64,[A-Za-z0-9+/=]+$/;

export interface RenderAssets {
  /** @font-face CSS (inlined for PDF, URL-based for the preview). */
  fontCss: string;
  logoDataUri?: string | null;
  /** Adds a visible "Draft" marker. */
  draft?: boolean;
  /** Adds screen-only sheet styling (shadow, page background) for the preview iframe. */
  screen?: boolean;
}

export function renderInvoiceHtml(doc: InvoiceDocument, assets: RenderAssets): string {
  const t = labels(doc.language);
  const locale = doc.language === "fr" ? "fr" : "en";
  const numLocale = doc.language === "fr" ? "fr-FR" : "en-GB";
  const money = (v: string) => formatMoney(v, doc.currency, numLocale);
  const date = (d: string | null) => (d ? formatDate(d, locale) : "");
  const accent = SAFE_COLOR.test(doc.theme.accent) ? doc.theme.accent : "#111111";
  const isCredit = doc.kind === "credit_note";
  const title = isCredit ? t.creditNote : t.invoice;
  const units = new Set(doc.lines.map((l) => l.unit));
  const unit = units.size === 1 ? [...units][0]! : "unit";
  const qtyLabel = unit === "hour" ? t.hours : unit === "day" ? t.days : t.qty;
  const rateLabel = unit === "hour" ? t.hourlyRate : unit === "day" ? t.dailyRate : t.unitPrice;
  const vatMentions = doc.tax.mentions.filter((m) => m.placement === "vat");
  const termMentions = doc.tax.mentions.filter((m) => m.placement === "terms");
  const footerMentions = doc.tax.mentions.filter((m) => m.placement === "footer");
  const workOrders = doc.theme.showWorkOrders ? doc.lines.filter((l) => l.tasks.length > 0) : [];
  const logo = assets.logoDataUri && SAFE_DATA_URI.test(assets.logoDataUri) ? assets.logoDataUri : null;

  const period =
    doc.periodStart && doc.periodEnd
      ? `${date(doc.periodStart)} ${t.to} ${date(doc.periodEnd)}`
      : doc.serviceDate
        ? date(doc.serviceDate)
        : "";

  const sellerIdentity = [
    doc.seller.siren && `${t.siren} ${doc.seller.siren}`,
    doc.seller.siret && `${t.siret} ${doc.seller.siret}`,
    doc.seller.ape && `${t.ape} ${doc.seller.ape}`,
    doc.seller.vatNumber && `${t.vatNo} ${doc.seller.vatNumber}`,
  ].filter(Boolean) as string[];

  const detailRows: [string, string][] = [
    [isCredit ? t.creditNoteNumber : t.invoiceNumber, doc.number ?? "—"],
    [t.issueDate, date(doc.issueDate)],
  ];
  if (doc.periodStart && doc.periodEnd) detailRows.push([t.servicePeriod, period]);
  if (doc.serviceDate) detailRows.push([t.serviceDate, date(doc.serviceDate)]);
  if (doc.dueDate && !isCredit) detailRows.push([t.dueDate, date(doc.dueDate)]);
  if (doc.reference) detailRows.push([t.reference, doc.reference]);
  if (doc.creditedInvoice) {
    detailRows.push([t.creditedInvoice, `${doc.creditedInvoice.number} (${date(doc.creditedInvoice.issueDate)})`]);
  }

  const lineRows = doc.lines
    .map(
      (l) => `
      <tr>
        <td class="desc">
          <div class="desc-title">${esc(l.description)}</div>
          ${l.workOrder ? `<div class="desc-sub">${esc(l.workOrder)}</div>` : ""}
        </td>
        <td class="num">${esc(formatQuantity(l.quantity, 2, numLocale))}</td>
        <td class="num">${esc(money(l.unitPrice))}</td>
        <td class="num strong">${esc(money(l.amount))}</td>
      </tr>`,
    )
    .join("");

  const vatRateLabel =
    doc.totals.vatRate !== "0" ? `${t.vat} ${formatDecimal(doc.totals.vatRate, doc.totals.vatRate.includes(".") ? 1 : 0, numLocale)}%` : t.vat;

  const workOrderBlocks = workOrders
    .map(
      (l) => `
      <div class="wo">
        <div class="wo-head">
          <span class="wo-name">${esc(l.workOrder || l.description)}</span>
          <span class="wo-qty">${esc(formatQuantity(l.quantity, 2, numLocale))} ${esc(qtyLabel.toLowerCase())}</span>
        </div>
        <ul>${l.tasks.map((task) => `<li>${esc(task)}</li>`).join("")}</ul>
      </div>`,
    )
    .join("");

  const paymentRows: [string, string][] = [
    [t.beneficiary, doc.payment.beneficiary],
    [t.bank, doc.payment.bankName],
    [t.iban, formatIban(doc.payment.iban)],
    [t.bic, doc.payment.bic],
    [t.paymentReference, doc.payment.reference ?? doc.number ?? "—"],
    [t.paymentMethod, t.bankTransfer],
  ].filter(([, v]) => Boolean(v)) as [string, string][];

  const dl = (rows: [string, string][], cls = "") =>
    `<dl class="${cls}">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`;

  return `<!doctype html>
<html lang="${doc.language}">
<head>
<meta charset="utf-8">
<title>${esc(title)} ${esc(doc.number ?? "")}</title>
<style>
${assets.fontCss}
@page { size: A4; margin: 16mm 0 18mm 0; }
:root { --ink: #111111; --muted: #6f6f6f; --faint: #a3a3a3; --rule: #e6e6e6; --accent: ${accent}; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body {
  font-family: "Inter Variable", "Inter", ui-sans-serif, system-ui, sans-serif;
  font-size: 8.6pt; line-height: 1.5; color: var(--ink);
  font-feature-settings: "cv11" 1, "ss01" 1;
  -webkit-font-smoothing: antialiased;
}
.sheet { padding: 0 18mm; }
${
  assets.screen
    ? `html { background: transparent; }
body { padding: 0; }
.sheet { width: 210mm; min-height: 297mm; margin: 0 auto; padding: 16mm 18mm 18mm; background: #fff; }`
    : ""
}
.label { font-size: 6.8pt; letter-spacing: 0.09em; text-transform: uppercase; color: var(--muted); font-weight: 500; }
header.top { display: flex; justify-content: space-between; align-items: flex-start; gap: 12mm; }
.brand { display: flex; align-items: center; gap: 3mm; min-height: 10mm; }
.brand img { max-height: 12mm; max-width: 40mm; object-fit: contain; }
.brand-name { font-size: 10pt; font-weight: 600; letter-spacing: -0.01em; }
.brand-name span { font-weight: 400; color: var(--muted); }
.title { text-align: right; }
.title h1 { font-size: 24pt; font-weight: 500; letter-spacing: -0.03em; line-height: 1; }
.title .number { margin-top: 2.2mm; font-size: 9pt; color: var(--muted); letter-spacing: 0.01em; }
.draft-flag { display: inline-block; margin-top: 2mm; font-size: 6.8pt; letter-spacing: 0.12em; text-transform: uppercase; color: #b45309; border: 0.6pt solid #f0c78a; padding: 0.6mm 2mm; border-radius: 1mm; }
.parties { display: grid; grid-template-columns: 1fr 1fr 1.1fr; gap: 8mm; margin-top: 10mm; padding-top: 5mm; border-top: 0.6pt solid var(--rule); }
.party .label { margin-bottom: 2mm; }
.party .name { font-weight: 600; font-size: 9pt; }
.party .lines { color: #333; }
.party .ids { margin-top: 1.6mm; color: var(--muted); font-size: 7.8pt; }
dl div { display: flex; justify-content: space-between; gap: 4mm; padding: 0.55mm 0; }
dl dt { color: var(--muted); white-space: nowrap; }
dl dd { text-align: right; font-weight: 500; }
table.items { width: 100%; border-collapse: collapse; margin-top: 10mm; }
.tnum, td.num, .totals .row span:last-child { font-feature-settings: "tnum" 1, "cv11" 1; }
table.items thead { display: table-header-group; }
table.items th { text-align: left; padding: 0 0 2.2mm; border-bottom: 0.6pt solid var(--ink); font-size: 6.8pt; letter-spacing: 0.09em; text-transform: uppercase; color: var(--muted); font-weight: 500; }
table.items th.num, table.items td.num { text-align: right; white-space: nowrap; padding-left: 6mm; }
table.items td { padding: 2.8mm 0; border-bottom: 0.6pt solid var(--rule); vertical-align: top; }
table.items tr { break-inside: avoid; }
.desc-title { font-weight: 500; font-size: 9pt; }
.desc-sub { color: var(--muted); font-size: 7.8pt; margin-top: 0.4mm; }
.strong { font-weight: 600; }
.summary { display: flex; justify-content: flex-end; margin-top: 3mm; break-inside: avoid; }
.totals { width: 78mm; }
.totals .row { display: flex; justify-content: space-between; padding: 1.2mm 0; }
.totals .row span:first-child { color: var(--muted); }
.totals .vat-note { color: var(--muted); font-size: 7.2pt; line-height: 1.45; padding: 0.6mm 0 1.6mm; text-align: left; }
.totals .grand { margin-top: 1.6mm; padding-top: 3mm; border-top: 0.6pt solid var(--ink); align-items: baseline; }
.totals .grand span:first-child { color: var(--ink); font-weight: 500; }
.totals .grand span:last-child { font-size: 15pt; font-weight: 600; letter-spacing: -0.02em; color: var(--accent); }
section.block { margin-top: 8.5mm; break-inside: avoid; }
section.block > .label { padding-bottom: 2.2mm; border-bottom: 0.6pt solid var(--rule); margin-bottom: 3mm; }
.wo { break-inside: avoid; padding: 0 0 3.2mm; }
.wo + .wo { padding-top: 3.2mm; border-top: 0.6pt dashed var(--rule); }
.wo-head { display: flex; justify-content: space-between; font-weight: 600; }
.wo-qty { font-weight: 500; color: var(--muted); }
.wo ul { margin-top: 1.4mm; padding-left: 4mm; color: #333; columns: ${workOrders.some((w) => w.tasks.length > 8) ? 2 : 1}; column-gap: 8mm; }
.wo li { margin: 0.4mm 0; break-inside: avoid; }
.pay { display: grid; grid-template-columns: 1.15fr 1fr; gap: 10mm; }
.pay dl dd { font-feature-settings: "cv11" 1; }
.terms p { color: #333; }
.terms p + p { margin-top: 1.6mm; }
.terms .fine { color: var(--muted); font-size: 7.4pt; }
.notes p { color: #333; }
footer.legal { margin-top: 8mm; padding-top: 3mm; border-top: 0.6pt solid var(--rule); color: var(--muted); font-size: 7pt; line-height: 1.55; break-inside: avoid; }
footer.legal p + p { margin-top: 0.8mm; }
section.annex { break-before: page; padding-top: 2mm; }
section.annex h2 { font-size: 13pt; font-weight: 600; letter-spacing: -0.01em; }
section.annex .for { margin-top: 1.2mm; color: var(--muted); }
section.annex table.items td { padding: 1.8mm 0; }
section.annex tfoot td { padding-top: 2.8mm; font-weight: 600; border-bottom: none; }
</style>
</head>
<body>
<div class="sheet">
<header class="top">
  <div class="brand">
    ${logo ? `<img src="${logo}" alt="">` : ""}
    <div class="brand-name">${esc(doc.seller.tradeName || doc.seller.name)}${
      !doc.seller.tradeName && doc.seller.legalStatus ? ` <span>${esc(doc.seller.legalStatus)}</span>` : ""
    }</div>
  </div>
  <div class="title">
    <h1>${esc(title)}</h1>
    <div class="number">${esc(doc.number ?? "")}</div>
    ${assets.draft ? `<div class="draft-flag">${esc(t.draft)}</div>` : ""}
  </div>
</header>

<div class="parties">
  <div class="party">
    <div class="label">${esc(t.from)}</div>
    <div class="name">${esc(doc.seller.name)}${doc.seller.legalStatus ? ` (${esc(doc.seller.legalStatus)})` : ""}</div>
    <div class="lines">${doc.seller.addressLines.map(esc).join("<br>")}${
      doc.seller.country ? `<br>${esc(countryName(doc.seller.country, doc.language))}` : ""
    }</div>
    <div class="ids">${[
      doc.seller.siren && `${t.siren} ${doc.seller.siren}`,
      doc.seller.vatNumber && `${t.vatNo} ${doc.seller.vatNumber}`,
      doc.seller.email,
      doc.seller.phone,
      doc.seller.website,
    ]
      .filter(Boolean)
      .map((v) => esc(v))
      .join("<br>")}</div>
  </div>
  <div class="party">
    <div class="label">${esc(t.billTo)}</div>
    <div class="name">${esc(doc.buyer.name)}</div>
    <div class="lines">${doc.buyer.addressLines.map(esc).join("<br>")}${
      doc.buyer.country ? `<br>${esc(countryName(doc.buyer.country, doc.language))}` : ""
    }</div>
    <div class="ids">${[
      doc.buyer.registrationNumber && `${t.regNo} ${doc.buyer.registrationNumber}`,
      doc.buyer.vatNumber && `${t.vatNo} ${doc.buyer.vatNumber}`,
    ]
      .filter(Boolean)
      .map((v) => esc(v))
      .join("<br>")}</div>
  </div>
  <div class="party">
    <div class="label">${esc(t.details)}</div>
    ${dl(detailRows)}
  </div>
</div>

<table class="items">
  <thead><tr>
    <th>${esc(t.description)}</th>
    <th class="num">${esc(qtyLabel)}</th>
    <th class="num">${esc(rateLabel)}</th>
    <th class="num">${esc(t.amount)}</th>
  </tr></thead>
  <tbody>${lineRows}</tbody>
</table>

<div class="summary">
  <div class="totals">
    <div class="row"><span>${esc(t.subtotal)}</span><span>${esc(money(doc.totals.subtotal))}</span></div>
    <div class="row"><span>${esc(vatRateLabel)}</span><span>${esc(money(doc.totals.vatAmount))}</span></div>
    ${vatMentions.map((m) => `<div class="vat-note">${esc(m.text)}</div>`).join("")}
    <div class="row grand"><span>${esc(isCredit ? t.totalCredited : t.totalDue)}</span><span>${esc(money(doc.totals.total))}</span></div>
  </div>
</div>

${
  isCredit
    ? ""
    : `<section class="block">
  <div class="pay">
    <div>
      <div class="label" style="padding-bottom:2.2mm;border-bottom:0.6pt solid var(--rule);margin-bottom:3mm">${esc(t.paymentDetails)}</div>
      ${dl(paymentRows)}
    </div>
    <div class="terms">
      <div class="label" style="padding-bottom:2.2mm;border-bottom:0.6pt solid var(--rule);margin-bottom:3mm">${esc(t.paymentTerms)}</div>
      <p>${nl2br(doc.payment.termsText)}</p>
      ${termMentions.map((m) => `<p class="fine">${esc(m.text)}</p>`).join("")}
    </div>
  </div>
</section>`
}

${
  workOrderBlocks
    ? `<section class="block">
  <div class="label">${esc(t.workOrders)}</div>
  ${workOrderBlocks}
</section>`
    : ""
}

${
  doc.notes
    ? `<section class="block notes">
  <div class="label">${esc(t.notes)}</div>
  <p>${nl2br(doc.notes)}</p>
</section>`
    : ""
}

<footer class="legal">
  <p>${esc(doc.seller.name)}${doc.seller.legalStatus ? ` — ${esc(doc.seller.legalStatus)}` : ""}${
    sellerIdentity.length ? ` · ${sellerIdentity.map(esc).join(" · ")}` : ""
  }</p>
  ${footerMentions.map((m) => `<p>${esc(m.text)}</p>`).join("")}
  ${doc.seller.extraLegal ? `<p>${nl2br(doc.seller.extraLegal)}</p>` : ""}
</footer>
${
  doc.timesheet && doc.timesheet.rows.length
    ? `<section class="annex">
  <h2>${esc(t.timesheet)}</h2>
  <p class="for">${esc(t.timesheetFor)} ${esc(title.toLowerCase())} ${esc(doc.number ?? "")}${period ? ` · ${esc(period)}` : ""}</p>
  <table class="items">
    <thead><tr><th>${esc(t.date)}</th><th>${esc(t.project)}</th><th>${esc(t.work)}</th><th class="num">${esc(t.hours)}</th></tr></thead>
    <tbody>${doc.timesheet.rows
      .map((r) => `<tr><td class="tnum">${esc(date(r.date))}</td><td>${esc(r.project)}</td><td>${esc(r.title)}</td><td class="num">${esc(formatQuantity(r.hours, 2, numLocale))}</td></tr>`)
      .join("")}</tbody>
    <tfoot><tr><td colspan="3">${esc(t.total)}</td><td class="num">${esc(formatQuantity(doc.timesheet.totalHours, 2, numLocale))}</td></tr></tfoot>
  </table>
</section>`
    : ""
}
</div>
</body>
</html>`;
}

/** Footer printed by Chromium on every page (page numbers). Same escaping rules. */
export function renderPdfFooter(doc: InvoiceDocument, fontCss = ""): string {
  const t = labels(doc.language);
  const title = doc.kind === "credit_note" ? t.creditNote : t.invoice;
  // Chromium renders header/footer templates apart from the page: fonts must be embedded again.
  return `<style>${fontCss}</style><div style="width:100%;padding:0 18mm;font-family:'Inter Variable',Helvetica,Arial,sans-serif;font-size:6.5pt;color:#a3a3a3;display:flex;justify-content:space-between;-webkit-print-color-adjust:exact">
<span>${esc(doc.seller.name)} · ${esc(title)} ${esc(doc.number ?? "")}</span>
<span>${esc(t.page)} <span class="pageNumber"></span> ${esc(t.of)} <span class="totalPages"></span></span>
</div>`;
}

