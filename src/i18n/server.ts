import "server-only";
import { acceptedLanguages, negotiateLanguages } from "@fluent/langneg";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { DEFAULT_LOCALE, INTL_LOCALE, isLocale, LOCALE_COOKIE, LOCALES, type Locale } from "./config";
import { translator } from "./translate";

/** The language of this request: the one chosen in the app, else the browser's, else English. */
export const getLocale = cache(async (): Promise<Locale> => {
  const chosen = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(chosen)) return chosen;
  const accepted = acceptedLanguages((await headers()).get("accept-language") ?? "");
  const [best] = negotiateLanguages(accepted, [...LOCALES], { defaultLocale: DEFAULT_LOCALE, strategy: "lookup" });
  return isLocale(best) ? best : DEFAULT_LOCALE;
});

/** For server components and actions: `const { t, locale } = await getI18n()`. */
export const getI18n = cache(async () => {
  const locale = await getLocale();
  return { locale, intl: INTL_LOCALE[locale], t: translator(locale) };
});
