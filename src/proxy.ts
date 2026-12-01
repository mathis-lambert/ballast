import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/server/auth/crypto";

/**
 * Optimistic gate: requests without a session cookie go to the sign-in page. The real check
 * (session lookup in the database) happens in every page, action and route via requireUser().
 * The JSON API authenticates with bearer tokens instead and is excluded here.
 */
export function proxy(request: NextRequest) {
  const hasSession = request.cookies.has(`__Host-${SESSION_COOKIE}`) || request.cookies.has(SESSION_COOKIE);
  if (!hasSession) {
    const url = request.nextUrl.clone();
    const next = `${request.nextUrl.pathname}${request.nextUrl.search}`;
    url.pathname = "/login";
    url.search = next !== "/" ? `?next=${encodeURIComponent(next)}` : "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!login|setup|api/v1|api/mcp|api/health|\\.well-known|oauth/register|oauth/token|oauth/revoke|_next|fonts|favicon.ico|robots.txt).*)",
  ],
};
