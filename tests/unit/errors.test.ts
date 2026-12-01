/** User errors speak English to the API and the assistant, and the reader's language in the interface. */
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { english, UserError } from "@/server/errors";
import { fieldErrors, sayFields } from "@/server/validation";
import { translator } from "@/i18n/translate";

const fr = translator("fr");

describe("UserError", () => {
  it("keeps an English message and localizes on demand", () => {
    const error = new UserError("errors-series-number-used", { args: { max: 12, next: 13 }, fields: { nextValue: "errors-series-number-field" } });
    expect(error.message).toBe("Number 12 is already used in this period; the next number must be at least 13.");
    expect(error.localize(english).fields).toEqual({ nextValue: "Must be at least 13" });
    expect(error.localize(fr)).toEqual({
      error: "Le numéro 12 est déjà utilisé sur cette période ; le prochain numéro doit être au moins 13.",
      fields: { nextValue: "Au moins 13" },
    });
  });

  it("reads several reasons one after the other", () => {
    const error = new UserError(["errors-issue-no-lines", "errors-issue-siren"]);
    expect(error.message).toBe("Add at least one line. Add your SIREN in Settings.");
    expect(error.localize(fr).error).toBe("Ajoutez au moins une ligne. Ajoutez votre SIREN dans les réglages.");
  });
});

describe("UserError.from", () => {
  it("gives meaning to invalid input, integrity refusals and duplicates, and nothing else", () => {
    const zod = UserError.from(z.object({ name: z.string().min(1, "errors-required") }).safeParse({ name: "" }).error);
    expect(zod?.status).toBe(422);
    expect(zod?.localize(fr)).toEqual({ error: "Certains champs sont à corriger.", fields: { name: "Obligatoire" } });

    const wrapped = { message: "Failed query: update invoices set notes = $1 params: secret", cause: { code: "23001", message: "Invoice INV-1 is issued and cannot be modified." } };
    expect(UserError.from(wrapped)?.message).toBe("Refused by an integrity rule: Invoice INV-1 is issued and cannot be modified.");
    expect(UserError.from({ cause: { code: "23505" } })?.status).toBe(409);
    expect(UserError.from(new Error("connection refused"))).toBeNull();
  });
});

describe("fieldErrors", () => {
  const schema = z.object({ name: z.string().trim().max(5).min(1, "errors-required"), code: z.string().max(3), email: z.string().refine(() => false, "errors-email") });

  it("maps our message ids and zod's own checks to messages", () => {
    const result = schema.safeParse({ name: "", code: "toolong", email: "x" });
    const issues = fieldErrors(result.error!);
    expect(issues).toEqual({ name: { id: "errors-required" }, code: { id: "errors-too-long", args: { max: 3 } }, email: { id: "errors-email" } });
    expect(sayFields(issues, fr)).toEqual({ name: "Obligatoire", code: "3 caractères au maximum", email: "Adresse e-mail invalide" });
  });
});
