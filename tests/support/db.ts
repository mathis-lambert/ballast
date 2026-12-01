/**
 * Integration test database: creates a throwaway PostgreSQL database, migrates it, and drops it.
 * Skips when TEST_DATABASE_URL is unset, e.g.
 *   TEST_DATABASE_URL=postgres://ballast:ballast@127.0.0.1:54330/ballast npm run test:integration
 */
import { randomBytes } from "node:crypto";
import postgres from "postgres";
import { createDb, type Db } from "@/server/db/client";
import { runMigrations } from "@/server/db/migrate";
import { ensureDefaults } from "@/server/services/workspace/bootstrap";
import { businessProfile, clients } from "@/server/db/schema";
import type { DraftInputData } from "@/server/validation";

export const TEST_URL = process.env.TEST_DATABASE_URL;

export interface TestDb {
  url: string;
  db: Db;
  sql: postgres.Sql;
  /** Opens an independent pool (to simulate other processes). */
  connect(max?: number): { db: Db; sql: postgres.Sql };
  drop(): Promise<void>;
}

export async function createTestDb(): Promise<TestDb> {
  if (!TEST_URL) throw new Error("TEST_DATABASE_URL is not set");
  const name = `ballast_test_${randomBytes(6).toString("hex")}`;
  const admin = postgres(TEST_URL, { max: 1, onnotice: () => {} });
  await admin.unsafe(`CREATE DATABASE ${name}`);
  const url = new URL(TEST_URL);
  url.pathname = `/${name}`;
  const { db, sql } = createDb(url.toString(), { max: 20 });
  await runMigrations(db);
  await ensureDefaults(db);
  const extra: postgres.Sql[] = [];
  return {
    url: url.toString(),
    db,
    sql,
    connect(max = 5) {
      const c = createDb(url.toString(), { max });
      extra.push(c.sql);
      return c;
    },
    async drop() {
      await Promise.all(extra.map((s) => s.end()));
      await sql.end();
      await admin.unsafe(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
      await admin.end();
    },
  };
}

export const ACTOR = { id: "test" };

export async function seedBasics(db: Db) {
  await db.insert(businessProfile).values({
    id: 1,
    legalName: "Jane Doe",
    legalStatus: "EI",
    addressLine1: "1 rue de l'Exemple",
    postalCode: "75001",
    city: "Paris",
    country: "FR",
    siren: "123456789",
    siret: "12345678900012",
    ape: "6201Z",
    vatNumber: "FR00123456789",
    bankBeneficiary: "Jane Doe",
    bankName: "Example Bank",
    iban: "FR7630006000011234567890189",
    bic: "AGRIFRPP",
  });
  const [client] = await db
    .insert(clients)
    .values({
      legalName: "Acme ApS",
      addressLine1: "Example Allé 1",
      postalCode: "1000",
      city: "Copenhagen",
      country: "DK",
      vatNumber: "DK12345678",
      currency: "DKK",
      hourlyRate: "600",
      taxRegime: "eu_reverse_charge",
    })
    .returning();
  return { client: client! };
}

export function draft(clientId: string, overrides: Partial<DraftInputData> = {}): DraftInputData {
  return {
    clientId,
    language: "en",
    issueDate: "2026-11-30",
    serviceDate: "2026-11-30",
    periodStart: "2026-11-01",
    periodEnd: "2026-11-30",
    dueDate: null,
    currency: "DKK",
    reference: null,
    taxRegime: "eu_reverse_charge",
    vatRate: "0",
    paymentTermsDays: 30,
    paymentTerms: null,
    notes: null,
    lines: [{ description: "Consultancy", workOrder: "WO-1", tasks: "Task A", quantity: "26.64", unit: "hour", unitPrice: "600" }],
    ...overrides,
  };
}
