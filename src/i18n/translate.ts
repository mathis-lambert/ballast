/**
 * Fluent, without React or Next: builds one bundle per language from the bundled .ftl sources and
 * returns `t(id, args)`. Pure, so it serves server components, client components and tests alike.
 *
 *   t("invoices-title")                 a message
 *   t("invoices-due", { days: 3 })      with variables (plurals and selectors live in the .ftl)
 *   t("search-field.placeholder")       an attribute of a message
 *
 * A missing message falls back to English, then to its id, so a gap shows up without breaking.
 */
import { FluentBundle, FluentResource, type FluentVariable } from "@fluent/bundle";
import { DEFAULT_LOCALE, INTL_LOCALE, type Locale } from "./config";
import { MESSAGES } from "./messages";

export type TranslateArgs = Record<string, FluentVariable>;
export type Translate = (id: string, args?: TranslateArgs) => string;

const bundles = new Map<Locale, FluentBundle>();

function bundleFor(locale: Locale): FluentBundle {
  let bundle = bundles.get(locale);
  if (!bundle) {
    // No bidi isolation marks: the interface is left-to-right and the marks would end up in titles and copied text.
    bundle = new FluentBundle(INTL_LOCALE[locale], { useIsolating: false });
    for (const source of MESSAGES[locale]) {
      const errors = bundle.addResource(new FluentResource(source));
      if (errors.length && process.env.NODE_ENV !== "production") console.warn(`[i18n] ${locale}:`, errors.map(String).join("; "));
    }
    bundles.set(locale, bundle);
  }
  return bundle;
}

function format(bundle: FluentBundle, id: string, args?: TranslateArgs): string | null {
  const [messageId, attribute] = id.split(".") as [string, string | undefined];
  const message = bundle.getMessage(messageId);
  const pattern = attribute ? message?.attributes[attribute] : message?.value;
  if (!pattern) return null;
  return bundle.formatPattern(pattern, args);
}

export function translator(locale: Locale): Translate {
  const primary = bundleFor(locale);
  const fallback = bundleFor(DEFAULT_LOCALE);
  return (id, args) => {
    const text = format(primary, id, args) ?? format(fallback, id, args);
    if (text !== null) return text;
    if (process.env.NODE_ENV !== "production") console.warn(`[i18n] missing message: ${id}`);
    return id;
  };
}
