/**
 * VAT regimes and the legal mentions they require.
 *
 * The engine is data-driven: mentions live in settings (editable when the law changes) and
 * carry conditions. `resolveMentions` picks the ones that apply to a given invoice. Defaults
 * reflect French rules verified in November 2026 (see docs/COMPLIANCE.md for sources).
 */
import { EU_COUNTRIES } from "../countries";

export const TAX_REGIMES = ["fr_franchise", "fr_vat", "eu_reverse_charge", "non_eu_export"] as const;
export type TaxRegime = (typeof TAX_REGIMES)[number];

export const TAX_REGIME_LABELS: Record<TaxRegime, string> = {
  fr_franchise: "France — VAT franchise (art. 293 B CGI)",
  fr_vat: "France — VAT charged",
  eu_reverse_charge: "EU business — reverse charge",
  non_eu_export: "Outside the EU — out of scope of French VAT",
};

export interface RegimeRules {
  /** VAT is charged on the invoice. */
  chargesVat: boolean;
  /** Included in the monthly DES (déclaration européenne de services). */
  reportedInDes: boolean;
  /** The customer's VAT number must be printed. */
  requiresCustomerVatNumber: boolean;
}

export const REGIME_RULES: Record<TaxRegime, RegimeRules> = {
  fr_franchise: { chargesVat: false, reportedInDes: false, requiresCustomerVatNumber: false },
  fr_vat: { chargesVat: true, reportedInDes: false, requiresCustomerVatNumber: false },
  eu_reverse_charge: { chargesVat: false, reportedInDes: true, requiresCustomerVatNumber: true },
  non_eu_export: { chargesVat: false, reportedInDes: false, requiresCustomerVatNumber: false },
};

/**
 * Suggests the regime for a B2B service from the seller's situation and the customer's country.
 * General rule for B2B services (art. 259-1° CGI): taxable where the customer is established.
 */
export function suggestRegime(input: {
  sellerVatFranchise: boolean;
  customerCountry: string;
  customerVatNumber?: string | null;
}): TaxRegime {
  const country = input.customerCountry.toUpperCase();
  if (country === "FR") return input.sellerVatFranchise ? "fr_franchise" : "fr_vat";
  if (EU_COUNTRIES.has(country)) {
    // Without a customer VAT number, the B2B rule can't be evidenced: treat as French supply.
    if (!input.customerVatNumber) return input.sellerVatFranchise ? "fr_franchise" : "fr_vat";
    return "eu_reverse_charge";
  }
  return "non_eu_export";
}

export type Language = "en" | "fr";

export interface LegalMention {
  id: string;
  /** Short label shown in settings. */
  label: string;
  enabled: boolean;
  /** Regimes the mention applies to; empty means all. */
  regimes: TaxRegime[];
  /** Only for business customers (all customers are B2B today, kept for future B2C). */
  b2bOnly: boolean;
  /** Where it is printed: next to the VAT line or in the legal footer. */
  placement: "vat" | "footer" | "terms";
  text: Record<Language, string>;
}

export const DEFAULT_MENTIONS: LegalMention[] = [
  {
    id: "vat-franchise",
    label: "VAT franchise",
    enabled: true,
    regimes: ["fr_franchise"],
    b2bOnly: false,
    placement: "vat",
    text: {
      en: "VAT not applicable, art. 293 B of the French Tax Code (TVA non applicable, art. 293 B du CGI).",
      fr: "TVA non applicable, art. 293 B du CGI.",
    },
  },
  {
    id: "reverse-charge",
    label: "Reverse charge (EU B2B services)",
    enabled: true,
    regimes: ["eu_reverse_charge"],
    b2bOnly: true,
    placement: "vat",
    text: {
      en: "Reverse charge (Autoliquidation): VAT to be accounted for by the customer, Article 196 of Council Directive 2006/112/EC.",
      fr: "Autoliquidation : TVA due par le preneur, art. 196 de la directive 2006/112/CE.",
    },
  },
  {
    id: "out-of-scope",
    label: "Services outside the EU",
    enabled: true,
    regimes: ["non_eu_export"],
    b2bOnly: true,
    placement: "vat",
    text: {
      en: "VAT not applicable: services supplied to a business established outside the EU, art. 259-1° of the French Tax Code.",
      fr: "TVA non applicable, art. 259-1° du CGI : prestation de services à un preneur établi hors de l'Union européenne.",
    },
  },
  {
    id: "late-penalties",
    label: "Late payment penalties",
    enabled: true,
    regimes: [],
    b2bOnly: true,
    placement: "terms",
    text: {
      en: "Late payment penalties: three times the French legal interest rate, due from the day after the due date (art. L441-10 French Commercial Code).",
      fr: "Pénalités de retard : trois fois le taux d'intérêt légal, exigibles dès le lendemain de l'échéance (art. L441-10 du Code de commerce).",
    },
  },
  {
    id: "recovery-fee",
    label: "€40 recovery fee",
    enabled: true,
    regimes: [],
    b2bOnly: true,
    placement: "terms",
    text: {
      en: "Fixed compensation for recovery costs in case of late payment: €40 (art. D441-5 French Commercial Code).",
      fr: "Indemnité forfaitaire pour frais de recouvrement en cas de retard de paiement : 40 € (art. D441-5 du Code de commerce).",
    },
  },
  {
    id: "no-discount",
    label: "Early payment discount",
    enabled: true,
    regimes: [],
    b2bOnly: false,
    placement: "terms",
    text: {
      en: "No discount for early payment.",
      fr: "Escompte pour paiement anticipé : néant.",
    },
  },
  {
    id: "operation-category",
    label: "Category of operation",
    enabled: true,
    regimes: [],
    b2bOnly: false,
    placement: "footer",
    text: {
      en: "Category of operation: supply of services.",
      fr: "Catégorie de l'opération : prestation de services.",
    },
  },
];

export function resolveMentions(
  mentions: LegalMention[],
  context: { regime: TaxRegime; b2b: boolean; language: Language },
): { id: string; placement: LegalMention["placement"]; text: string }[] {
  return mentions
    .filter((m) => m.enabled)
    .filter((m) => m.regimes.length === 0 || m.regimes.includes(context.regime))
    .filter((m) => !m.b2bOnly || context.b2b)
    .map((m) => ({ id: m.id, placement: m.placement, text: m.text[context.language] || m.text.en }));
}
