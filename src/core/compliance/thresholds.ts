/**
 * Legal thresholds that depend on the seller's tax status, by year.
 *
 * There is no official machine-readable source for these figures: they come from the finance
 * laws, the CGI and URSSAF publications, and change every year or every three years. This table
 * is the single place to update them (see docs/COMPLIANCE.md, "Yearly update"). A year missing
 * from the table falls back to the closest known year and is reported as `stale`, so the UI can
 * say the figures need checking instead of silently using old ones.
 */
import Big from "big.js";
import { dec, formatMoneyCompact, type DecimalInput } from "../money";

export const TAX_STATUSES = ["micro", "real"] as const;
export type TaxStatus = (typeof TAX_STATUSES)[number];
export const ACTIVITY_KINDS = ["services_bnc", "services_bic", "sales"] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];
export interface BusinessStatus {
  taxStatus: TaxStatus;
  activityKind: ActivityKind;
  vatFranchise: boolean;
  versementLiberatoire: boolean;
}

interface YearValues {
  /** Micro regime ceiling (art. 50-0 and 102 ter CGI), on revenue received excl. VAT. */
  microCeiling: { services: string; sales: string };
  /** VAT franchise (art. 293 B CGI): base and higher thresholds. */
  vatFranchise: { services: [string, string]; sales: [string, string] };
  /** Upper bound of the simplified real regime (régime réel simplifié). */
  simplifiedCeiling: { services: string; sales: string };
  /** Versement libératoire: reference tax income (RFR of year N-2) per tax share. */
  vlIncomePerShare: string;
  /** Income that validates one retirement quarter: 150 × hourly SMIC on 1 January. */
  retirementQuarterIncome: string;
}

const TABLE: Record<number, YearValues> = {
  2025: {
    microCeiling: { services: "77700", sales: "188700" },
    vatFranchise: { services: ["37500", "41250"], sales: ["85000", "93500"] },
    simplifiedCeiling: { services: "254000", sales: "840000" },
    vlIncomePerShare: "28797",
    retirementQuarterIncome: "1782", // SMIC 11.88
  },
  2026: {
    // Micro and simplified ceilings are set for 2026–2028.
    microCeiling: { services: "83600", sales: "203100" },
    vatFranchise: { services: ["37500", "41250"], sales: ["85000", "93500"] },
    simplifiedCeiling: { services: "286000", sales: "945000" },
    vlIncomePerShare: "29315",
    retirementQuarterIncome: "1803", // SMIC 12.02
  },
};

/** Flat allowance (abattement) the micro-social regime applies before computing income. */
const MICRO_ALLOWANCE: Record<ActivityKind, string> = {
  services_bnc: "34",
  services_bic: "50",
  sales: "71",
};

const DEDICATED_ACCOUNT = "10000";
const CFE_EXEMPTION = "5000";

const SOURCES = {
  micro: "https://bpifrance-creation.fr/encyclopedie/micro-entreprise-regime-auto-entrepreneur/lessentiel-ce-regime/seuils-du-regime-micro",
  vat: "https://entreprendre.service-public.gouv.fr/vosdroits/F21746",
  simplified: "https://www.economie.gouv.fr/entreprises/gerer-sa-fiscalite-et-ses-impots/limpot-sur-les-benefices-ir-et/imposition-des-entreprises-quest-ce-que-le-regime-reel-simplifie",
  vl: "https://www.impots.gouv.fr/professionnel/le-versement-liberatoire",
  microSocial: "https://entreprendre.service-public.gouv.fr/vosdroits/F37353",
  cfe: "https://www.impots.gouv.fr/professionnel/cotisation-fonciere-des-entreprises-cfe",
} as const;

export const THRESHOLD_IDS = ["micro_ceiling", "vat_franchise", "simplified_ceiling", "retirement_quarters", "dedicated_account", "cfe_exemption", "versement_liberatoire"] as const;
export type ThresholdId = (typeof THRESHOLD_IDS)[number];

export interface Threshold {
  id: ThresholdId;
  label: string;
  /** ceiling: stay under it · goal: reach it · condition: a rule checked elsewhere (no figure to compare). */
  kind: "ceiling" | "goal" | "condition";
  limit: string | null;
  higher?: string;
  source: string;
}

export interface ThresholdSet {
  year: number;
  /** Year the figures come from: differs from `year` when the table doesn't cover it yet. */
  valuesYear: number;
  stale: boolean;
  /** What the figures are compared with: money received (micro) or invoiced (real regime). */
  basis: "received" | "invoiced";
  items: Threshold[];
}

export const KNOWN_YEARS = Object.keys(TABLE).map(Number).sort();

function valuesFor(year: number): { values: YearValues; valuesYear: number } {
  const valuesYear = KNOWN_YEARS.includes(year) ? year : year > KNOWN_YEARS.at(-1)! ? KNOWN_YEARS.at(-1)! : KNOWN_YEARS[0]!;
  return { values: TABLE[valuesYear]!, valuesYear };
}

/** Income → revenue: what a micro-entrepreneur must receive to validate one retirement quarter. */
export function revenuePerRetirementQuarter(income: DecimalInput, activity: ActivityKind): string {
  const kept = dec("100").minus(dec(MICRO_ALLOWANCE[activity])).div("100");
  return dec(income).div(kept).round(0, Big.roundUp).toFixed(0);
}

/** The thresholds that apply to a business in a given year. */
export function thresholdsFor(status: BusinessStatus, year: number): ThresholdSet {
  const { values, valuesYear } = valuesFor(year);
  const services = status.activityKind !== "sales";
  const kind = services ? "services" : "sales";
  const items: Threshold[] = [];

  if (status.taxStatus === "micro") {
    items.push({
      id: "micro_ceiling",
      label: "Micro-entreprise ceiling",
      kind: "ceiling",
      limit: values.microCeiling[kind],
      source: SOURCES.micro,
    });
  }
  if (status.vatFranchise) {
    const [base, higher] = values.vatFranchise[kind];
    items.push({
      id: "vat_franchise",
      label: "VAT franchise",
      kind: "ceiling",
      limit: base,
      higher,
      source: SOURCES.vat,
    });
  }
  if (status.taxStatus === "real") {
    items.push({
      id: "simplified_ceiling",
      label: "Simplified real regime ceiling",
      kind: "ceiling",
      limit: values.simplifiedCeiling[kind],
      source: SOURCES.simplified,
    });
  }
  if (status.taxStatus === "micro") {
    items.push({
      id: "retirement_quarters",
      label: "Retirement quarters",
      kind: "goal",
      limit: revenuePerRetirementQuarter(values.retirementQuarterIncome, status.activityKind),
      source: SOURCES.microSocial,
    });
    items.push({
      id: "dedicated_account",
      label: "Dedicated bank account",
      kind: "ceiling",
      limit: DEDICATED_ACCOUNT,
      source: SOURCES.microSocial,
    });
    items.push({
      id: "cfe_exemption",
      label: "CFE exemption",
      kind: "ceiling",
      limit: CFE_EXEMPTION,
      source: SOURCES.cfe,
    });
    if (status.versementLiberatoire) {
      items.push({
        id: "versement_liberatoire",
        label: "Versement libératoire",
        kind: "condition",
        limit: values.vlIncomePerShare,
        source: SOURCES.vl,
      });
    }
  }

  return {
    year,
    valuesYear,
    stale: valuesYear !== year,
    basis: status.taxStatus === "micro" ? "received" : "invoiced",
    items,
  };
}

/* ------------------------------------------------------------------ evaluation */

export type ThresholdState = "ok" | "near" | "over" | "critical" | "info";

/** How a threshold reading reads: crossed once is still within tolerance (a warning); only "critical" is bad. */
export function thresholdTone(state: ThresholdState): "ink" | "warn" | "bad" {
  return state === "critical" ? "bad" : state === "near" || state === "over" ? "warn" : "ink";
}

/** A reading's sentence for the interface: a message id and its variables (`…Eur` ones are amounts in euros). */
export interface ThresholdNote {
  id: string;
  args?: Record<string, string | number>;
}

export interface ThresholdReading extends Threshold {
  /** Amount compared with the limit (EUR), or null for conditions. */
  value: string | null;
  /** 0–1, display geometry only. */
  share: number;
  state: ThresholdState;
  /** What it means for this business, in one English sentence (the assistant and the API read it). */
  message: string;
  /** The same sentence for the interface, translated there (src/i18n/domain/thresholds.ts). */
  note: ThresholdNote;
  /** Retirement only: quarters validated (0–4). */
  quarters?: number;
}

const NEAR = "0.8";

/**
 * Compare a year's revenue with each threshold. `previous` is the same figure for the year before:
 * several rules only bite after two years in a row over the limit.
 */
export function evaluateThresholds(set: ThresholdSet, amount: DecimalInput, previous: DecimalInput): ThresholdReading[] {
  const value = dec(amount);
  const prev = dec(previous);
  const y = set.year;
  const whole = (v: DecimalInput) => dec(v).round(0, Big.roundUp).toFixed(0);
  const eur = (v: DecimalInput) => formatMoneyCompact(whole(v), "EUR");
  const share = (limit: string) => Math.min(1, Number(value.div(dec(limit)).toFixed(4))); // display only
  /** The English sentence (for the assistant) and its message id (for the interface). */
  const say = (id: string, message: string, args?: ThresholdNote["args"]) => ({ message, note: { id, args } });

  return set.items.map((t): ThresholdReading => {
    const base = {
      ...t,
      value: value.toFixed(2),
      share: t.limit ? share(t.limit) : 0,
    };
    const limit = dec(t.limit ?? "0");
    const over = value.gt(limit);
    const near = !over && value.gte(limit.times(NEAR));
    const left = say("threshold-left", `${eur(limit.minus(value))} left`, { leftEur: whole(limit.minus(value)) });

    switch (t.id) {
      case "micro_ceiling":
        if (over && prev.gt(limit)) return { ...base, state: "critical", ...say("threshold-micro-critical", `Over two years in a row: the micro regime ends on 1 January ${y + 1}.`, { nextYear: y + 1 }) };
        if (over) return { ...base, state: "over", ...say("threshold-micro-over", `Over this year. Stay under it in ${y + 1} to keep the micro regime.`, { nextYear: y + 1 }) };
        return { ...base, state: near ? "near" : "ok", ...left };

      case "vat_franchise": {
        const higher = dec(t.higher!);
        if (value.gt(higher)) return { ...base, share: 1, state: "critical", ...say("threshold-vat-critical", "Over the higher threshold: charge VAT from the invoice that crossed it.") };
        if (over)
          return {
            ...base,
            state: "over",
            ...say("threshold-vat-over", `Over the threshold: charge VAT from 1 January ${y + 1}, or from the day you cross ${eur(higher)}.`, { nextYear: y + 1, higherEur: whole(higher) }),
          };
        return { ...base, state: near ? "near" : "ok", ...left };
      }

      case "simplified_ceiling":
        if (over && prev.gt(limit)) return { ...base, state: "critical", ...say("threshold-simplified-critical", `Over two years in a row: the normal real regime applies from ${y + 1}.`, { nextYear: y + 1 }) };
        if (over) return { ...base, state: "over", ...say("threshold-simplified-over", `Over this year. Stay under it in ${y + 1} to keep the simplified regime.`, { nextYear: y + 1 }) };
        return { ...base, state: near ? "near" : "ok", ...left };

      case "retirement_quarters": {
        const quarters = Math.min(4, Number(value.div(limit).round(0, Big.roundDown).toFixed(0)));
        const next = limit.times(String(quarters + 1)).minus(value);
        return {
          ...base,
          share: quarters / 4,
          quarters,
          state: quarters === 4 ? "ok" : "info",
          ...(quarters === 4
            ? say("threshold-quarters-all", "All 4 quarters validated for the year.")
            : say("threshold-quarters-next", `${eur(next)} more validates quarter ${quarters + 1}. About ${eur(limit)} each.`, { nextEur: whole(next), quarter: quarters + 1, eachEur: whole(limit) })),
        };
      }

      case "dedicated_account":
        if (over && prev.gt(limit)) return { ...base, state: "over", ...say("threshold-account-required", "Over two years in a row: a bank account used only for the business is required.") };
        if (over) return { ...base, state: "info", ...say("threshold-account-over", `Over this year. If ${y + 1} is over too, a dedicated bank account becomes required.`, { nextYear: y + 1 }) };
        return { ...base, state: "ok", ...say("threshold-account-ok", "Not required while you stay under it two years in a row.") };

      case "cfe_exemption":
        return over
          ? { ...base, state: "info", ...say("threshold-cfe-over", `Over it: CFE will be due for ${y + 2}, based on ${y} revenue.`, { cfeYear: y + 2, year: y }) }
          : { ...base, state: "ok", ...say("threshold-cfe-ok", `Under it: no CFE for ${y + 2}.`, { cfeYear: y + 2 }) };

      case "versement_liberatoire":
        return {
          ...base,
          value: null,
          share: 0,
          state: "info",
          ...say("threshold-vl", `Your ${y - 2} reference tax income must stay under ${eur(limit)} per tax share to keep the option.`, { refYear: y - 2, limitEur: whole(limit) }),
        };
    }
  });
}
