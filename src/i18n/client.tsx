"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { INTL_LOCALE, type Locale } from "./config";
import { translator, type Translate } from "./translate";

interface I18n {
  locale: Locale;
  /** Intl locale for dates and numbers ("en-GB", "fr-FR"). */
  intl: string;
  t: Translate;
}

const I18nContext = createContext<I18n | null>(null);

/** Set once in the root layout with the request's language. */
export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  const value = useMemo(() => ({ locale, intl: INTL_LOCALE[locale], t: translator(locale) }), [locale]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/** For client components: `const { t, locale } = useI18n()`. */
export function useI18n(): I18n {
  const i18n = useContext(I18nContext);
  if (!i18n) throw new Error("useI18n needs I18nProvider");
  return i18n;
}
