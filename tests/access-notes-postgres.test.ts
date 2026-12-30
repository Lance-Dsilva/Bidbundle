import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
const state = vi.hoisted(() => ({ client: null as any }));
vi.mock("@/lib/server/db", () => ({ db: new Proxy({}, { get: (_, key) => { const value = state.client[key]; return typeof value === "function" ? value.bind(state.client) : value; } }) }));
import { purgeStaleAccessNotes } from "@/lib/server/access-notes";
// Explicit disposable local database only; never uses DATABASE_URL/DIRECT_URL.
const url = process.env.ACCESS_NOTES_TEST_DATABASE_URL;
const enabled = Boolean(url);
let pool: Pool;
describe.skipIf(!enabled)("access notes real PostgreSQL retention", () => {
  beforeAll(async () => {
    const parsed = new URL(url!);
    if (!["127.0.0.1", "localhost"].includes(parsed.hostname) || parsed.pathname !== "/review171") throw new Error("Use the disposable local review171 database only");
    pool = new Pool({ connectionString: url });
    state.client = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
    await pool.query(`DO $$ BEGIN CREATE TYPE "ServiceAgreementStatus" AS ENUM ('active', 'completed', 'cancelled'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
      DO $$ BEGIN CREATE TYPE "ServiceVisitStatus" AS ENUM ('unscheduled', 'scheduled', 'en_route', 'in_progress', 'blocked', 'completed', 'cancelled', 'skipped'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    await pool.query(`CREATE TABLE IF NOT EXISTS "CommunityUnit" (id text PRIMARY KEY, "accessNotes" text);
      CREATE TABLE IF NOT EXISTS "ServiceAgreement" (id text PRIMARY KEY, status text, "updatedAt" timestamp);
      CREATE TABLE IF NOT EXISTS "ServiceOccurrence" (id text PRIMARY KEY, "agreementId" text, "closedAt" timestamp);
      CREATE TABLE IF NOT EXISTS "ServiceTemplateEnrollment" (id text PRIMARY KEY, "unitId" text, "agreementId" text, status text, "cancelledAt" timestamp, "joinedAt" timestamp);
      CREATE TABLE IF NOT EXISTS "ServiceVisit" (id text PRIMARY KEY, "unitId" text, "occurrenceId" text, status text, "updatedAt" timestamp, "completedAt" timestamp, "statusChangedAt" timestamp);`);
    await pool.query(`ALTER TABLE "ServiceAgreement" ALTER COLUMN status TYPE "ServiceAgreementStatus" USING status::"ServiceAgreementStatus";
      ALTER TABLE "ServiceVisit" ALTER COLUMN status TYPE "ServiceVisitStatus" USING status::"ServiceVisitStatus";
      ALTER TABLE "CommunityUnit" ADD COLUMN IF NOT EXISTS "updatedAt" timestamp DEFAULT now();`);
  });
  beforeEach(async () => {
    vi.stubEnv("ACCESS_NOTES_RETENTION_ENABLED", "true");
    await pool.query('TRUNCATE "CommunityUnit", "ServiceAgreement", "ServiceOccurrence", "ServiceTemplateEnrollment", "ServiceVisit"');
  });
  afterAll(async () => { vi.unstubAllEnvs(); await state.client?.$disconnect(); await pool?.end(); });
  async function seed(status: string, agreement = "active", completedAt: string | null = null) {
    await pool.query(`INSERT INTO "CommunityUnit" (id, "accessNotes") VALUES ('home', 'private');
      INSERT INTO "ServiceAgreement" VALUES ('agreement', '${agreement}', '2026-09-01');
      INSERT INTO "ServiceOccurrence" VALUES ('occurrence', 'agreement', '2026-09-01');`);
    await pool.query(`INSERT INTO "ServiceVisit" VALUES ('visit', 'home', 'occurrence', $1, '2026-09-01', $2, '2026-09-01')`, [status, completedAt]);
  }
  const now = new Date("2026-12-10");
  it.each(["in_progress", "blocked", "scheduled"])("keeps old %s work while agreement remains active", async (status) => {
    await seed(status, "completed"); expect(await purgeStaleAccessNotes(now)).toBe(0);
  });
  it("keeps recently completed work even if its other dates are old", async () => {
    await seed("completed", "completed", "2026-12-09"); expect(await purgeStaleAccessNotes(now)).toBe(0);
  });
  it("deletes old ended work and retains homes never served", async () => {
    await seed("completed", "completed", "2026-09-01");
    await pool.query(`INSERT INTO "CommunityUnit" (id, "accessNotes") VALUES ('never-served', 'private')`);
    expect(await purgeStaleAccessNotes(now)).toBe(1);
    expect((await pool.query('SELECT "accessNotes" FROM "CommunityUnit" WHERE id=$1', ['never-served'])).rows[0].accessNotes).toBe('private');
  });
  it("keeps recently cancelled home enrollment", async () => {
    await seed("completed", "completed", "2026-09-01");
    await pool.query(`INSERT INTO "ServiceTemplateEnrollment" VALUES ('enrollment', 'home', 'agreement', 'cancelled', '2026-12-09', '2026-09-01')`);
    expect(await purgeStaleAccessNotes(now)).toBe(0);
  });
  // The agreement goes on for the neighbors and was just edited (#142).
  async function seedShared(enrollment: string, cancelledAt: string | null) {
    await seed("completed", "active", "2026-09-01");
    await pool.query(`UPDATE "ServiceAgreement" SET "updatedAt"='2026-12-09'`);
    await pool.query(`INSERT INTO "CommunityUnit" (id) VALUES ('neighbor')`);
    await pool.query(`INSERT INTO "ServiceTemplateEnrollment" VALUES ('mine', 'home', 'agreement', $1, $2, '2026-08-01'), ('theirs', 'neighbor', 'agreement', 'active', NULL, '2026-08-01')`, [enrollment, cancelledAt]);
  }
  it("deletes notes 30 days after a home leaves, while neighbors keep the service", async () => {
    await seedShared("cancelled", "2026-09-01"); expect(await purgeStaleAccessNotes(now)).toBe(1);
  });
  it("keeps notes of a home that left less than 30 days ago, is still enrolled, or joined again", async () => {
    await seedShared("cancelled", "2026-11-20"); expect(await purgeStaleAccessNotes(now)).toBe(0);
    await pool.query(`UPDATE "ServiceTemplateEnrollment" SET status='active', "cancelledAt"=NULL WHERE id='mine'`);
    expect(await purgeStaleAccessNotes(now)).toBe(0);
    await pool.query(`UPDATE "ServiceTemplateEnrollment" SET status='cancelled', "cancelledAt"='2026-09-01' WHERE id='mine'`);
    await pool.query(`INSERT INTO "ServiceTemplateEnrollment" VALUES ('again', 'home', 'agreement', 'active', NULL, '2026-09-02')`);
    expect(await purgeStaleAccessNotes(now)).toBe(0);
  });
  it("keeps notes for a service without enrollments while its agreement is active", async () => {
    await seed("completed", "active", "2026-09-01"); expect(await purgeStaleAccessNotes(now)).toBe(0);
  });
  it("bounds one cleanup to 200 homes", async () => {
    await seed("completed", "completed", "2026-09-01");
    await pool.query(`INSERT INTO "CommunityUnit" (id, "accessNotes") SELECT 'home-' || n, 'private' FROM generate_series(1, 200) n;
      INSERT INTO "ServiceVisit" SELECT 'visit-' || n, 'home-' || n, 'occurrence', 'completed', '2026-09-01'::timestamp, '2026-09-01'::timestamp, '2026-09-01'::timestamp FROM generate_series(1,200) n;`);
    expect(await purgeStaleAccessNotes(now)).toBe(200);
    expect((await pool.query('SELECT count(*)::int AS count FROM "CommunityUnit" WHERE "accessNotes" IS NOT NULL')).rows[0].count).toBe(1);
  });
  it("does not race an in-flight service activation", async () => {
    await seed("completed", "completed", "2026-09-01");
    const writer = await pool.connect();
    try {
      await writer.query('BEGIN');
      await writer.query(`UPDATE "ServiceAgreement" SET status='active' WHERE id='agreement'`);
      await expect(purgeStaleAccessNotes(now)).rejects.toThrow();
      await writer.query('COMMIT');
      expect(await purgeStaleAccessNotes(now)).toBe(0);
      expect((await pool.query('SELECT "accessNotes" FROM "CommunityUnit" WHERE id=$1', ['home'])).rows[0].accessNotes).toBe('private');
    } finally { await writer.query('ROLLBACK'); writer.release(); }
  });
  it("does not race an in-flight resident edit", async () => {
    await seed("completed", "completed", "2026-09-01");
    const writer = await pool.connect();
    try {
      await writer.query('BEGIN');
      await writer.query(`UPDATE "CommunityUnit" SET "accessNotes"='edited' WHERE id='home'`);
      await expect(purgeStaleAccessNotes(now)).rejects.toThrow();
      await writer.query('COMMIT');
      expect((await pool.query('SELECT "accessNotes" FROM "CommunityUnit" WHERE id=$1', ['home'])).rows[0].accessNotes).toBe('edited');
    } finally { await writer.query('ROLLBACK'); writer.release(); }
  });
});
