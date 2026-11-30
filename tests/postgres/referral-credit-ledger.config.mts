import { resolve } from "node:path";
import { defineConfig } from "vitest/config";
const raw=process.env.TEST_DATABASE_URL;
if(!raw) throw Error("Explicit owned referral database required");
const u=new URL(raw);
if(u.hostname!=="127.0.0.1" || u.port!=="53955" || u.pathname!=="/referral_test_v2" || u.username!=="referral_test" || !u.password || u.search || u.hash) throw Error("Refusing non-owned referral database");
process.env.DATABASE_URL=raw;delete process.env.DIRECT_URL;delete process.env.STRIPE_SECRET_KEY;delete process.env.RESEND_API_KEY;delete process.env.CLERK_SECRET_KEY;
process.env.RATE_LIMIT_IDENTIFIER_SECRET="synthetic-referral-only";
export default defineConfig({resolve:{alias:{"@":resolve(import.meta.dirname,"../../src"),"server-only":resolve(import.meta.dirname,"../stubs/server-only.ts"),"next/server":resolve(import.meta.dirname,"../../node_modules/next/server.js")}},test:{environment:"node",include:["tests/postgres/referral-credit-ledger.postgres.ts"],fileParallelism:false,testTimeout:30000,hookTimeout:30000}});
