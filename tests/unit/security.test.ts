import { describe, expect, it } from "vitest";
import { safeNext } from "@/server/safe-redirect";
import { clientIp, rateLimited, recordAttempt } from "@/server/auth/rate-limit";

describe("safeNext", () => {
  it("keeps same-origin paths", () => {
    expect(safeNext("/invoices/abc?tab=x")).toBe("/invoices/abc?tab=x");
    expect(safeNext("/oauth/authorize?client_id=ballast_cli_1&redirect_uri=https%3A%2F%2Fclaude.ai")).toContain("/oauth/authorize");
  });

  it("refuses anything that can leave the origin", () => {
    for (const bad of ["//evil.com", "/\t/evil.com", "/\\evil.com", "https://evil.com", "javascript:alert(1)", " /x", "", null, 42]) {
      expect(safeNext(bad), String(bad)).toBeNull();
    }
  });
});

describe("clientIp", () => {
  it("ignores client-supplied X-Forwarded-For entries", () => {
    // The client sent "1.1.1.1"; our proxy appended the real address.
    expect(clientIp(new Headers({ "x-forwarded-for": "1.1.1.1, 203.0.113.7" }))).toBe("203.0.113.7");
    expect(clientIp(new Headers({ "x-real-ip": "198.51.100.2", "x-forwarded-for": "1.1.1.1" }))).toBe("198.51.100.2");
    expect(clientIp(new Headers())).toBe("direct");
  });
});

describe("rate limiter", () => {
  it("counts attempts and isn't reset by a flood of other keys", () => {
    const key = `test:${Math.random()}`;
    for (let i = 0; i < 5; i++) recordAttempt(key);
    expect(rateLimited(key, 5)).toBe(true);
    for (let i = 0; i < 25_000; i++) rateLimited(`flood:${i}`); // checks alone store nothing
    expect(rateLimited(key, 5)).toBe(true);
  });
});
