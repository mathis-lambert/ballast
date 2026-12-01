"use server";

import { cookies } from "next/headers";
import { cookieSecure } from "@/server/env";
import { isLocale, LOCALE_COOKIE } from "./config";

/** Remembers the interface language for this browser. The caller refreshes the page. */
export async function setLocaleAction(locale: string): Promise<void> {
  if (!isLocale(locale)) return;
  (await cookies()).set(LOCALE_COOKIE, locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true, secure: cookieSecure() });
}
