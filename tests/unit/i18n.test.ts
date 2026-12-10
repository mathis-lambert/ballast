/**
 * Guards the translations: every Fluent file parses, English and French define the same messages
 * (and attributes), and every `t("…")` in the code names a message that exists.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { FluentResource } from "@fluent/bundle";
import { describe, expect, it } from "vitest";
import { LOCALES } from "@/i18n/config";
import { translator } from "@/i18n/translate";

const MESSAGES = join(__dirname, "../../src/i18n/messages");
const SRC = join(__dirname, "../../src");

/** "id" and "id.attr" for every message and term of a locale, per namespace file. */
function ids(locale: string): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const file of readdirSync(join(MESSAGES, locale)).filter((f) => f.endsWith(".ftl"))) {
    const source = readFileSync(join(MESSAGES, locale, file), "utf8");
    const resource = new FluentResource(source);
    const set = new Set<string>();
    for (const entry of resource.body) {
      set.add(entry.id);
      for (const attr of Object.keys(entry.attributes)) set.add(`${entry.id}.${attr}`);
    }
    out.set(file, set);
  }
  return out;
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

describe("translations", () => {
  it("parse without errors", () => {
    for (const locale of LOCALES) {
      for (const file of readdirSync(join(MESSAGES, locale)).filter((f) => f.endsWith(".ftl"))) {
        const source = readFileSync(join(MESSAGES, locale, file), "utf8");
        // FluentResource skips what it can't parse; compare with the ids the text declares.
        const declared = [...source.matchAll(/^(-?[a-zA-Z][\w-]*)\s*=/gm)].map((m) => m[1]);
        expect(new FluentResource(source).body.map((e) => e.id), `${locale}/${file}`).toEqual(declared);
      }
    }
  });

  it("define the same messages in every language", () => {
    const [first, ...others] = LOCALES;
    const reference = ids(first);
    for (const locale of others) {
      const current = ids(locale);
      expect([...current.keys()].sort(), `${locale}: namespace files`).toEqual([...reference.keys()].sort());
      for (const [file, set] of reference) {
        const other = current.get(file) ?? new Set();
        expect([...set].filter((id) => !other.has(id)), `missing in ${locale}/${file}`).toEqual([]);
        expect([...other].filter((id) => !set.has(id)), `only in ${locale}/${file}`).toEqual([]);
      }
    }
  });

  it("cover every message id used in the code", () => {
    const known = new Set([...ids("en").values()].flatMap((s) => [...s]));
    const missing: string[] = [];
    // translate.ts only shows ids in its documentation comment.
    for (const file of sourceFiles(SRC).filter((f) => !f.endsWith("i18n/translate.ts"))) {
      const text = readFileSync(file, "utf8");
      for (const m of text.matchAll(/\bt\(\s*"([a-z][\w-]*(?:\.[\w-]+)?)"/g)) {
        if (!known.has(m[1]!)) missing.push(`${relative(SRC, file)}: ${m[1]}`);
      }
      // Error ids travel without t() (UserError, zod messages) and are said at the boundary.
      for (const m of text.matchAll(/"(errors-[a-z0-9-]+)"/g)) {
        if (!known.has(m[1]!)) missing.push(`${relative(SRC, file)}: ${m[1]}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it("format plurals and fall back to English", () => {
    const fr = translator("fr");
    expect(fr("due-in", { days: 1 })).toBe("Échéance dans 1 jour");
    expect(fr("due-in", { days: 3 })).toBe("Échéance dans 3 jours");
    expect(translator("en")("due-late", { days: 2 })).toBe("2 days late");
    expect(fr("no-such-message")).toBe("no-such-message");
  });
});
