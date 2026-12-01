/** EU member states (ISO 3166-1 alpha-2). VIES uses "EL" for Greece; see `viesCountryCode`. */
export const EU_COUNTRIES = new Set([
  "AT", "BE", "BG", "CY", "CZ", "DE", "DK", "EE", "ES", "FI", "FR", "GR", "HR", "HU", "IE",
  "IT", "LT", "LU", "LV", "MT", "NL", "PL", "PT", "RO", "SE", "SI", "SK",
]);

export function viesCountryCode(iso: string): string {
  return iso.toUpperCase() === "GR" ? "EL" : iso.toUpperCase();
}

/** Splits "DK12345678" into the VIES country prefix and the number. */
export function splitVatNumber(vat: string): { country: string; number: string } | null {
  const clean = vat.replace(/[\s.\-]/g, "").toUpperCase();
  const m = /^([A-Z]{2})([0-9A-Z+*]{2,13})$/.exec(clean);
  if (!m) return null;
  return { country: m[1]!, number: m[2]! };
}

export const COUNTRY_NAMES: Record<string, string> = {
  AT: "Austria", BE: "Belgium", BG: "Bulgaria", CY: "Cyprus", CZ: "Czechia", DE: "Germany",
  DK: "Denmark", EE: "Estonia", ES: "Spain", FI: "Finland", FR: "France", GR: "Greece",
  HR: "Croatia", HU: "Hungary", IE: "Ireland", IT: "Italy", LT: "Lithuania", LU: "Luxembourg",
  LV: "Latvia", MT: "Malta", NL: "Netherlands", PL: "Poland", PT: "Portugal", RO: "Romania",
  SE: "Sweden", SI: "Slovenia", SK: "Slovakia", GB: "United Kingdom", CH: "Switzerland",
  NO: "Norway", IS: "Iceland", US: "United States", CA: "Canada", AU: "Australia",
  NZ: "New Zealand", JP: "Japan", SG: "Singapore", AE: "United Arab Emirates", IL: "Israel",
  MA: "Morocco", TN: "Tunisia", SN: "Senegal", BR: "Brazil", IN: "India", CN: "China",
  HK: "Hong Kong", KR: "South Korea", MX: "Mexico", ZA: "South Africa", MC: "Monaco",
};

export const COUNTRY_NAMES_FR: Record<string, string> = {
  DK: "Danemark", FR: "France", DE: "Allemagne", ES: "Espagne", IT: "Italie", BE: "Belgique",
  NL: "Pays-Bas", GB: "Royaume-Uni", CH: "Suisse", US: "États-Unis", SE: "Suède", NO: "Norvège",
  IE: "Irlande", LU: "Luxembourg", PT: "Portugal", AT: "Autriche", FI: "Finlande", PL: "Pologne",
};

export function countryName(code: string, language: "en" | "fr" = "en"): string {
  const c = code.toUpperCase();
  if (language === "fr") return COUNTRY_NAMES_FR[c] ?? COUNTRY_NAMES[c] ?? c;
  return COUNTRY_NAMES[c] ?? c;
}

export const CURRENCIES = ["EUR", "DKK", "SEK", "NOK", "CHF", "GBP", "USD", "CAD", "AUD", "JPY", "PLN", "CZK", "HUF"];

/** Flag emoji for an ISO country code or a VIES VAT prefix (EL → GR, XI → GB). Empty if unknown. */
export function flagEmoji(code: string): string {
  const upper = code.toUpperCase();
  const iso = upper === "EL" ? "GR" : upper === "XI" ? "GB" : upper;
  if (!/^[A-Z]{2}$/.test(iso)) return "";
  return String.fromCodePoint(...[...iso].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}
