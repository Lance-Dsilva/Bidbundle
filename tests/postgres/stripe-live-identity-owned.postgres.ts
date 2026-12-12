import { it, expect } from "vitest";
import { Client } from "pg";
import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";

it("upgrades sandbox identities without clearing them and isolates live identity updates", async () => {
  const url = new URL(process.env.TEST_DATABASE_URL!);
  const database = `reviewlive_preserve_${randomUUID().replaceAll("-", "")}`;
  const admin = new Client({ connectionString: url.toString() });
  await admin.connect();
  await admin.query(`CREATE DATABASE "${database}"`);
  url.pathname = `/${database}`;
  const client = new Client({ connectionString: url.toString() });
  try {
    await client.connect();
    const migration = "20261211000000_stripe_live_identity";
    const migrations = (await readdir("prisma/migrations", { withFileTypes: true })).filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
    for (const name of migrations.filter(name => name < migration)) await client.query(await readFile(`prisma/migrations/${name}/migration.sql`, "utf8"));
    await client.query(`INSERT INTO "User" ("id","clerkUserId","email","fullName","role","updatedAt","stripeTestCustomerId") VALUES ('owned_provider','owned_provider','owned@example.invalid','Owned provider','provider',NOW(),'cus_preserved_test')`);
    await client.query(`INSERT INTO "ProviderProfile" ("id","userId","updatedAt","stripeTestAccountId","stripeTestPayoutStatus") VALUES ('owned_profile','owned_provider',NOW(),'acct_preserved_test','active')`);
    await client.query(await readFile(`prisma/migrations/${migration}/migration.sql`, "utf8"));
    expect((await client.query(`SELECT "stripeTestCustomerId", "stripeLiveCustomerId" FROM "User" WHERE "id"='owned_provider'`)).rows[0]).toEqual({stripeTestCustomerId:"cus_preserved_test",stripeLiveCustomerId:null});
    expect((await client.query(`SELECT "stripeTestAccountId", "stripeTestPayoutStatus", "stripeLiveAccountId", "stripeLivePayoutStatus" FROM "ProviderProfile" WHERE "id"='owned_profile'`)).rows[0]).toEqual({stripeTestAccountId:"acct_preserved_test",stripeTestPayoutStatus:"active",stripeLiveAccountId:null,stripeLivePayoutStatus:"not_connected"});
    await client.query(`UPDATE "User" SET "stripeLiveCustomerId"='cus_live_fixture' WHERE "id"='owned_provider'`);
    await client.query(`UPDATE "ProviderProfile" SET "stripeLiveAccountId"='acct_live_fixture',"stripeLivePayoutStatus"='pending' WHERE "id"='owned_profile'`);
    expect((await client.query(`SELECT "stripeTestCustomerId", "stripeLiveCustomerId" FROM "User" WHERE "id"='owned_provider'`)).rows[0]).toEqual({stripeTestCustomerId:"cus_preserved_test",stripeLiveCustomerId:"cus_live_fixture"});
    expect((await client.query(`SELECT "stripeTestAccountId", "stripeTestPayoutStatus" FROM "ProviderProfile" WHERE "id"='owned_profile'`)).rows[0]).toEqual({stripeTestAccountId:"acct_preserved_test",stripeTestPayoutStatus:"active"});
  } finally {
    await client.end();
    await admin.query(`DROP DATABASE "${database}"`);
    await admin.end();
  }
});
