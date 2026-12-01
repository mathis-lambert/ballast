import "server-only";
import path from "node:path";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  DATABASE_URL: z.string().url(),
  /** Where invoice PDFs, receipts and logos are stored (a persistent volume in Docker). */
  DATA_DIR: z.string().default(path.join(process.cwd(), "data")),
  /** Public URL of the app, used for the Origin check of the JSON API and absolute links. */
  APP_URL: z.string().url().optional(),
  /** One-time token required to create the admin account on first launch. */
  SETUP_TOKEN: z.string().min(16).optional(),
  /** Path to a Chromium/Chrome binary for PDF rendering. Auto-detected when unset. */
  CHROMIUM_PATH: z.string().optional(),
  /** Secure cookies. Defaults to true in production; set to false only for plain-HTTP LAN tests. */
  COOKIE_SECURE: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
  SESSION_DAYS: z.coerce.number().int().min(1).max(90).default(14),
  /** In-app assistant: any OpenAI-compatible endpoint (OpenRouter by default). Disabled without a key. */
  AI_BASE_URL: z.string().url().default("https://openrouter.ai/api/v1"),
  AI_API_KEY: z.string().optional(),
  OPENROUTER_API_KEY: z.string().optional(),
  AI_MODEL: z.string().default("anthropic/claude-sonnet-5.5"),
}).superRefine((v, ctx) => {
  // In production the OAuth issuer and token audience must not depend on request headers.
  if (v.NODE_ENV === "production" && !v.APP_URL) {
    ctx.addIssue({ code: "custom", path: ["APP_URL"], message: "required in production (public https URL of the app)" });
  }
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

export function env(): Env {
  if (!cached) {
    // Empty variables (e.g. `APP_URL=` in compose) mean "unset".
    const raw = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== undefined && v !== ""));
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
      throw new Error(`Invalid environment configuration: ${issues}`);
    }
    cached = parsed.data;
  }
  return cached;
}

export function cookieSecure(): boolean {
  const e = env();
  return e.COOKIE_SECURE ?? e.NODE_ENV === "production";
}
