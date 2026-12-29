import { resolve } from "node:path";
import { defineConfig } from "vitest/config";
const raw = process.env.TEST_DATABASE_URL;
if (!raw) throw new Error("Explicit owned recurring test URL required");
const url = new URL(raw);
if (url.protocol !== "postgresql:" || url.hostname !== "127.0.0.1" || url.port !== "53952" || url.pathname !== "/bundleen_issue56_test_recurring" || url.username !== "bundleen_issue43_runner_cards" || url.search || url.hash) throw new Error("Only owned recurring disposable database allowed");
process.env.DATABASE_URL = raw;
delete process.env.DIRECT_URL;
Object.assign(process.env, {
  RECURRING_PLANS: "1", STRIPE_TEST_APP_URL: "https://sandbox.example.invalid", RECURRING_TEST_PAYMENTS: "1", STRIPE_TEST_PAYMENTS: "1", STRIPE_MODE: "test", STRIPE_SECRET_KEY: ["sk", "test", "fixtureOnly"].join("_"),
  SERVICE_TEMPLATE_REQUESTS: "1", SERVICE_QUALITY_INTAKE: "1", BUNDLEEN_FEE_BPS: "1000", BUNDLEEN_FEE_MIN_CENTS: "200",
  PROVIDER_DOCUMENT_BLOB_READ_WRITE_TOKEN: "owned-fixture-only", VISIT_PHOTO_BLOB_READ_WRITE_TOKEN: "owned-fixture-only", RATE_LIMIT_IDENTIFIER_SECRET: "owned-fixture-only",
});
export default defineConfig({
  resolve: { alias: { "@": resolve(import.meta.dirname, "../../src"), "server-only": resolve(import.meta.dirname, "../stubs/server-only.ts"), "next/server": resolve(import.meta.dirname, "../../node_modules/next/server.js") } },
  test: { environment: "node", include: ["tests/postgres/announcement-approval.postgres.ts"], fileParallelism: false, testTimeout: 120_000, hookTimeout: 60_000 },
});
