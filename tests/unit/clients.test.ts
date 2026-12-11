/** Client identity: the website a client is saved with, and how its icon is found safely. */
import { describe, expect, it } from "vitest";
import { declaredIcons, isPublicAddress } from "@/server/services/clients/site-icon";
import { clientInput } from "@/server/validation";

const base = { legalName: "Acme", addressLine1: "1 rue", postalCode: "75001", city: "Paris", country: "FR", currency: "EUR", paymentTermsDays: 30, language: "fr", taxRegime: "fr_franchise" };

describe("client website", () => {
  const website = (v: string) => clientInput.safeParse({ ...base, website: v });
  it("keeps one https address, scheme optional", () => {
    expect(website("acme.com").data?.website).toBe("https://acme.com");
    expect(website("http://www.acme.com/fr/#top").data?.website).toBe("https://www.acme.com/fr");
    expect(website("").data?.website).toBeNull();
  });
  it("refuses what is not a web address", () => {
    expect(website("localhost").success).toBe(false);
    expect(website("ftp://acme.com").success).toBe(false);
    expect(website("not an address").success).toBe(false);
  });
});

describe("site icons", () => {
  it("fetches only public addresses", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "192.168.1.10", "172.20.0.1", "169.254.169.254", "100.64.0.1", "::1", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "0.0.0.0"]) expect(isPublicAddress(ip), ip).toBe(false);
    for (const ip of ["93.184.216.34", "2606:4700::1111", "::ffff:8.8.8.8"]) expect(isPublicAddress(ip), ip).toBe(true);
  });
  it("prefers the largest declared icon, https only, relative to the page", () => {
    const html = `<link rel="icon" href="/favicon-16.png" sizes="16x16"><link rel='apple-touch-icon' href='/touch.png'>
      <link rel="icon" type="image/svg+xml" href="https://cdn.acme.com/icon.svg"><link rel="icon" href="http://acme.com/plain.png" sizes="64x64">
      <link rel="stylesheet" href="/site.css">`;
    expect(declaredIcons(html, new URL("https://acme.com/fr/")).map(String)).toEqual(["https://cdn.acme.com/icon.svg", "https://acme.com/touch.png", "https://acme.com/favicon-16.png"]);
  });
});
