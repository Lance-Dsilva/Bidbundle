import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { HOME_DETAILS } from "@/lib/service-templates/schema";

/**
 * #118: the database only accepts the home details in HOME_DETAILS. A detail
 * added in code without widening the CHECK would make every join of a service
 * that asks it fail, so the two lists must match exactly.
 */
it("allows exactly the HOME_DETAILS keys and answers in CommunityUnitHomeDetail", () => {
  const dir = path.join(process.cwd(), "prisma/migrations");
  const latest = readdirSync(dir, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort().reverse()
    .map((name) => readFileSync(path.join(dir, name, "migration.sql"), "utf8"))
    .find((sql) => sql.includes('"CommunityUnitHomeDetail_known_detail"'));
  expect(latest, "a migration defines CommunityUnitHomeDetail_known_detail").toBeDefined();
  const check = latest!.slice(latest!.indexOf('"CommunityUnitHomeDetail_known_detail"'));
  const inDatabase = [...check.slice(0, check.indexOf(")))") + 3).matchAll(/\('([a-z0-9_]+)', '([a-z0-9_]+)'\)/g)].map(([, detail, answer]) => `${detail}=${answer}`).sort();
  const inCode = Object.entries(HOME_DETAILS).flatMap(([detail, { answers }]) => answers.map(([answer]) => `${detail}=${answer}`)).sort();
  expect(inDatabase).toEqual(inCode);
});
