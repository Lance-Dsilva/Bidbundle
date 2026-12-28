import { resolve } from "node:path";
import { defineConfig } from "vitest/config";
const raw = process.env.TEST_DATABASE_URL;
if (!raw) throw new Error("Set TEST_DATABASE_URL to an owned local reviewlive database.");
const url = new URL(raw);
if (url.hostname !== "127.0.0.1" || !url.pathname.startsWith("/reviewlive_")) throw new Error("Only an owned local reviewlive database is allowed.");
export default defineConfig({
  resolve: { alias: { "@": resolve(import.meta.dirname, "../../src"), "server-only": resolve(import.meta.dirname, "../stubs/server-only.ts") } },
  test: { environment: "node", include: ["tests/postgres/stripe-live-identity-owned.postgres.ts"], testTimeout: 30_000 },
});
