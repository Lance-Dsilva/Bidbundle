import { resolve } from "node:path";
import { defineConfig } from "vitest/config";
// Opt-in only: never use the application/shared database for these fixtures.
const raw = process.env.TEST_DATABASE_URL;
if (!raw) throw new Error("Set TEST_DATABASE_URL to an owned disposable review168169 database.");
const url = new URL(raw);
if (url.hostname !== "127.0.0.1" || !url.pathname.startsWith("/review168169_")) throw new Error("Only a local owned review168169 database is allowed.");
process.env.DATABASE_URL = raw;
delete process.env.DIRECT_URL;
export default defineConfig({
  resolve: { alias: { "@": resolve(import.meta.dirname, "../../src"), "server-only": resolve(import.meta.dirname, "../stubs/server-only.ts"), "next/server": resolve(import.meta.dirname, "../../node_modules/next/server.js") } },
  test: { environment: "node", include: ["tests/postgres/interest-address-owned.postgres.ts"], testTimeout: 30_000 },
});
