/**
 * Errors a person may read. They carry a message id (Fluent, `errors.ftl` or an area's file) and
 * its variables, so each boundary says them in its own language: server actions in the interface
 * language (`attempt`), the REST API, MCP and the assistant in English.
 *
 * `UserError.from` is the one place that decides what an error means: our own UserErrors, invalid
 * input (zod), a refusal by an integrity trigger and a duplicate value. Anything else is logged and
 * hidden by the boundary.
 */
import { z } from "zod";
import { translator, type Translate, type TranslateArgs } from "@/i18n/translate";
import { fieldErrors, sayFields, type FieldIssue } from "./validation";

export const english = translator("en");

export interface UserErrorOptions {
  args?: TranslateArgs;
  /** Field → message id (with the error's variables) or a full issue. */
  fields?: Record<string, string | FieldIssue>;
  status?: number;
}

export class UserError extends Error {
  readonly status: number;
  readonly fields?: Record<string, FieldIssue>;

  /** `id` may be several messages read one after the other (e.g. every reason an invoice can't be issued). */
  constructor(
    readonly id: string | string[],
    readonly options: UserErrorOptions = {},
  ) {
    super(say(english, id, options.args));
    this.name = "UserError";
    this.status = options.status ?? 400;
    this.fields =
      options.fields &&
      Object.fromEntries(Object.entries(options.fields).map(([field, issue]) => [field, typeof issue === "string" ? { id: issue, args: options.args } : issue]));
  }

  /** The message and field errors in the language of `t`. */
  localize(t: Translate): { error: string; fields?: Record<string, string> } {
    return { error: say(t, this.id, this.options.args), fields: this.fields && sayFields(this.fields, t) };
  }

  /** What an error means to a person, or null when it must stay hidden (a bug, an outage). */
  static from(error: unknown): UserError | null {
    if (error instanceof UserError) return error;
    if (error instanceof z.ZodError) return new UserError("errors-fields", { fields: fieldErrors(error), status: 422 });
    const pg = postgresError(error);
    // 23001: raised by our integrity triggers (drizzle/0001_integrity.sql), with a readable message.
    if (pg?.code === "23001") return new UserError("errors-integrity", { args: { detail: pg.message ?? "" }, status: 409 });
    if (pg?.code === "23505") return new UserError("errors-duplicate", { status: 409 });
    return null;
  }
}

export class NotFoundError extends UserError {
  constructor(id: string) {
    super(id, { status: 404 });
    this.name = "NotFoundError";
  }
}

/** The error as an agent reads it (MCP, assistant): the message, then each field's problem. */
export function agentMessage(error: UserError): string {
  const { error: message, fields } = error.localize(english);
  return fields ? `${message} ${Object.entries(fields).map(([field, text]) => `${field}: ${text}.`).join(" ")}` : message;
}

function say(t: Translate, id: string | string[], args?: TranslateArgs) {
  return (Array.isArray(id) ? id : [id]).map((i) => t(i, args)).join(" ");
}

/** The PostgreSQL error, raised directly or wrapped by Drizzle (whose message embeds query parameters). */
function postgresError(error: unknown): { code?: string; message?: string } | undefined {
  const e = error as { code?: string; message?: string; cause?: { code?: string; message?: string } } | undefined;
  return e?.code ? e : e?.cause;
}
