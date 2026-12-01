/** Helpers to read FormData into plain objects for zod. */
import { UserError } from "./errors";
export function formObject(form: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of form.entries()) if (typeof value === "string") out[key] = value;
  return out;
}

export function formBool(form: FormData, key: string): boolean {
  const v = form.get(key);
  return v === "on" || v === "true" || v === "1";
}

export function formList(form: FormData, key: string): string[] {
  return String(form.get(key) ?? "")
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export async function formFile(form: FormData, key: string, maxBytes = 10 * 1024 * 1024): Promise<{ name: string; data: Uint8Array } | null> {
  const value = form.get(key);
  if (!value || typeof value === "string" || value.size === 0) return null;
  if (value.size > maxBytes) throw new UserError("errors-file-too-large", { args: { mb: Math.round(maxBytes / 1024 / 1024) } });
  return { name: value.name, data: new Uint8Array(await value.arrayBuffer()) };
}
