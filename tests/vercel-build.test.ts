import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

const ROOT = resolve(import.meta.dirname, "..");
const SCRIPT = resolve(ROOT, "scripts/vercel-build.sh");
const scratchDirectories: string[] = [];

/**
 * Exercise the actual script with harmless local executable doubles. The child
 * environment is deliberately built from scratch: no credentials, database,
 * inherited VERCEL_ENV or real package manager can reach these checks.
 */
function runBuild(environment?: string, nextExit = 0, npmExit = 0, verification?: { preExit: number; postExit: number }, keyExit = 0, database = { preExit: 0, postExit: 0 }, modeExit = 0) {
  const cwd = mkdtempSync(join(tmpdir(), "bundleen-build-guard-"));
  scratchDirectories.push(cwd);
  const bin = join(cwd, "bin");
  const localBin = join(cwd, "node_modules/.bin");
  mkdirSync(bin, { recursive: true });
  mkdirSync(localBin, { recursive: true });
  const log = join(cwd, "commands.log");
  function command(path: string, name: string, status: number) {
    writeFileSync(path, `#!/bin/sh\nprintf '%s' '${name}' >> "$GUARD_TEST_LOG"\nprintf ' <%s>' "$@" >> "$GUARD_TEST_LOG"\nprintf '\\n' >> "$GUARD_TEST_LOG"\nexit ${status}\n`);
    chmodSync(path, 0o755);
  }
  command(join(localBin, "next"), "next", nextExit);
  command(join(bin, "npm"), "npm", npmExit);
  // Shadow node too: verification tests observe orchestration only, never run
  // the verifier or open a database. The marker distinguishes pre/post calls.
  const node = join(bin, "node");
  writeFileSync(node, `#!/bin/sh
printf '%s' 'node' >> "$GUARD_TEST_LOG"
printf ' <%s>' "$@" >> "$GUARD_TEST_LOG"
printf '\\n' >> "$GUARD_TEST_LOG"
case "$1" in
  scripts/verify-stripe-mode.mjs) exit ${modeExit} ;;
  scripts/verify-access-notes-key.mjs) exit ${keyExit} ;;
  scripts/verify-database-release.mjs)
    if [ "$2" = "--postflight" ]; then exit ${database.postExit}; fi
    exit ${database.preExit} ;;
  scripts/verify-stripe-beta-release.mjs)
    if [ -f "$GUARD_TEST_NODE_MARKER" ]; then exit ${verification?.postExit ?? 95}; fi
    : > "$GUARD_TEST_NODE_MARKER"
    exit ${verification?.preExit ?? 95} ;;
  *) exit 96 ;;
esac
`);
  chmodSync(node, 0o755);
  // Either direct or npx-style Prisma execution becomes observable and fails.
  command(join(localBin, "prisma"), "prisma", 93);
  command(join(bin, "prisma"), "prisma", 93);
  command(join(bin, "npx"), "npx", 94);
  const env: NodeJS.ProcessEnv = { NODE_ENV: "test", PATH: `${bin}:/usr/bin:/bin`, GUARD_TEST_LOG: log, GUARD_TEST_NODE_MARKER: join(cwd, "node-called") };
  if (verification) env.VERIFY_STRIPE_BETA_RELEASE = "1";
  if (environment !== undefined) env.VERCEL_ENV = environment;
  const result = spawnSync("/bin/bash", [SCRIPT], { cwd, env, encoding: "utf8", timeout: 5_000 });
  const commands = existsSync(log) ? readFileSync(log, "utf8").trim().split("\n") : [];
  expect(result.error).toBeUndefined();
  return { ...result, commands };
}

afterEach(() => {
  for (const directory of scratchDirectories.splice(0)) rmSync(directory, { recursive: true, force: true });
});

describe("Vercel build environment safety", () => {
  it("wires Vercel to the Bash guard and preserves the existing outbox schedule", () => {
    const config = JSON.parse(readFileSync(resolve(ROOT, "vercel.json"), "utf8"));
    expect(config.buildCommand).toBe("bash scripts/vercel-build.sh");
    expect(config.crons).toEqual([{ path: "/api/jobs/outbox", schedule: "0 13 * * *" }]);
    expect(() => execFileSync("/bin/bash", ["-n", SCRIPT], { stdio: "pipe" })).not.toThrow();
  });

  it.each(["preview", "development"])("%s compiles with the installed Next executable only", (environment) => {
    const result = runBuild(environment);
    expect(result.status).toBe(0);
    expect(result.commands).toEqual(["node <scripts/verify-stripe-mode.mjs>", "next <build>"]);
  });

  it("stops before migrations when the encryption key check fails", () => {
    const result = runBuild("production", 0, 0, undefined, 32);
    expect(result.status).toBe(32);
    expect(result.commands).toEqual(["node <scripts/verify-stripe-mode.mjs>", "node <scripts/verify-access-notes-key.mjs>"]);
  });

  it("production delegates to the unchanged migration-bearing package build", () => {
    const pkg = JSON.parse(readFileSync(resolve(ROOT, "package.json"), "utf8"));
    expect(pkg.scripts.build).toBe("prisma migrate deploy && next build");
    const result = runBuild("production");
    expect(result.status).toBe(0);
    expect(result.commands).toEqual(["node <scripts/verify-stripe-mode.mjs>", "node <scripts/verify-access-notes-key.mjs>", "node <scripts/verify-database-release.mjs>", "npm <run> <build>", "node <scripts/verify-database-release.mjs> <--postflight>"]);
  });

  it("runs enabled production preflight, build and postflight in order", () => {
    const result = runBuild("production", 0, 0, { preExit: 0, postExit: 0 });
    expect(result.status).toBe(0);
    expect(result.commands).toEqual(["node <scripts/verify-stripe-mode.mjs>", "node <scripts/verify-access-notes-key.mjs>", "node <scripts/verify-database-release.mjs>", "node <scripts/verify-stripe-beta-release.mjs>", "npm <run> <build>", "node <scripts/verify-database-release.mjs> <--postflight>", "node <scripts/verify-stripe-beta-release.mjs>"]);
  });

  it("stops before the production build when preflight fails", () => {
    const result = runBuild("production", 0, 0, { preExit: 31, postExit: 0 });
    expect(result.status).toBe(31);
    expect(result.commands).toEqual(["node <scripts/verify-stripe-mode.mjs>", "node <scripts/verify-access-notes-key.mjs>", "node <scripts/verify-database-release.mjs>", "node <scripts/verify-stripe-beta-release.mjs>"]);
  });

  it("does not run postflight after a failed production build", () => {
    const result = runBuild("production", 0, 41, { preExit: 0, postExit: 0 });
    expect(result.status).toBe(41);
    expect(result.commands).toEqual(["node <scripts/verify-stripe-mode.mjs>", "node <scripts/verify-access-notes-key.mjs>", "node <scripts/verify-database-release.mjs>", "node <scripts/verify-stripe-beta-release.mjs>", "npm <run> <build>"]);
  });

  it("fails the production build result when postflight rejects the applied schema", () => {
    const result = runBuild("production", 0, 0, { preExit: 0, postExit: 43 });
    expect(result.status).toBe(43);
    expect(result.commands).toEqual(["node <scripts/verify-stripe-mode.mjs>", "node <scripts/verify-access-notes-key.mjs>", "node <scripts/verify-database-release.mjs>", "node <scripts/verify-stripe-beta-release.mjs>", "npm <run> <build>", "node <scripts/verify-database-release.mjs> <--postflight>", "node <scripts/verify-stripe-beta-release.mjs>"]);
  });

  it.each([undefined, "", "staging", "Preview", "preview ", "production\npreview"])("refuses absent or unrecognized environment %j before running any command", (environment) => {
    const result = runBuild(environment);
    expect(result.status).not.toBe(0);
    expect(result.commands).toEqual([]);
    expect(result.stderr).toMatch(/VERCEL_ENV/);
  });

  it.each(["preview", "development"])("propagates the %s Next compilation exit code without falling back to migrations", (environment) => {
    const result = runBuild(environment, 37);
    expect(result.status).toBe(37);
    expect(result.commands).toEqual(["node <scripts/verify-stripe-mode.mjs>", "next <build>"]);
  });

  it("propagates production package build failure without retrying another command", () => {
    const result = runBuild("production", 0, 41);
    expect(result.status).toBe(41);
    expect(result.commands).toEqual(["node <scripts/verify-stripe-mode.mjs>", "node <scripts/verify-access-notes-key.mjs>", "node <scripts/verify-database-release.mjs>", "npm <run> <build>"]);
  });
});

it('blocks all build work on payment mode mismatch',()=>{
 const result=runBuild('production',0,0,undefined,0,undefined,38);
 expect(result.status).toBe(38);
 expect(result.commands).toEqual(['node <scripts/verify-stripe-mode.mjs>']);
});
it('generic database preflight blocks migration even without the sandbox verifier',()=>{
 const result=runBuild('production',0,0,undefined,0,{preExit:39,postExit:0});
 expect(result.status).toBe(39);
 expect(result.commands.some(command=>command.startsWith('npm'))).toBe(false);
});
it('generic database postflight blocks publication even without the sandbox verifier',()=>{
 const result=runBuild('production',0,0,undefined,0,{preExit:0,postExit:40});
 expect(result.status).toBe(40);
 expect(result.commands.at(-1)).toBe('node <scripts/verify-database-release.mjs> <--postflight>');
});
