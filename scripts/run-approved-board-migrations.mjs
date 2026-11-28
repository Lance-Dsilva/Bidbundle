import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import pg from 'pg';
import { migrationManifest, verifyStripeBetaRelease } from './verify-stripe-beta-release.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const approvedManifest = 'ce08106e1458374c5a53dda19cbf73abbf56d489f3b8460696167af264a34235';
const approvedRef = 'codex/board-migration-preview';
const approvedProject = 'prj_EMVLzw9kIdInYQ66ljrqW8qEeQ3H';

function assertScope(env) {
  if (env.VERCEL_ENV !== 'preview' || env.VERCEL_GIT_COMMIT_REF !== approvedRef ||
    env.VERCEL_PROJECT_ID !== approvedProject) throw new Error('Runner scope rejected');
}
function databaseTarget(env) {
  const raw = env.DIRECT_URL || env.DATABASE_URL;
  let url;
  try { url = new URL(raw ?? ''); } catch { throw new Error('Database target unavailable'); }
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname) throw new Error('Database target unavailable');
  // Match prisma.config.ts exactly; preflight and Prisma must use one target.
  if (url.hostname.endsWith('.neon.tech') && url.hostname.includes('-pooler.')) {
    url.hostname = url.hostname.replace('-pooler.', '.');
  }
  return url.toString();
}
function assertManifest(manifest) {
  if (!(manifest instanceof Map) || manifest.size !== 71) throw new Error('Approved manifest required');
  const pairs = [...manifest].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  if (createHash('sha256').update(JSON.stringify(pairs)).digest('hex') !== approvedManifest) throw new Error('Approved manifest required');
}
function migrationEnvironment(env, connectionString) {
  const child = {};
  // Prisma needs a runtime and one database, never billing/email/API keys.
  for (const name of ['PATH', 'HOME', 'TMPDIR', 'TMP', 'TEMP', 'LANG', 'LC_ALL', 'LC_CTYPE', 'TZ']) {
    if (typeof env[name] === 'string') child[name] = env[name];
  }
  return { ...child, DIRECT_URL: connectionString, DATABASE_URL: connectionString,
    CI: '1', CHECKPOINT_DISABLE: '1', PRISMA_HIDE_UPDATE_MESSAGE: '1' };
}
function deployPrisma({ env }) {
  return new Promise((resolve, reject) => {
    // Intentionally discard all Prisma output, which can include connection
    // metadata or database errors. No credential ever leaves the build process.
    const child = spawn(process.execPath, [path.join(root, 'node_modules/prisma/build/index.js'), 'migrate', 'deploy'], {
      cwd: root, env, stdio: 'ignore', timeout: 180000, killSignal: 'SIGTERM',
    });
    child.once('error', () => reject(new Error('Approved migration execution failed')));
    child.once('close', (code, signal) => {
      if (code === 0 && !signal) resolve();
      else reject(new Error('Approved migration execution failed'));
    });
  });
}

/** Explicitly approved migration-only cloud runner. Dependencies are injectable
 * for mock-only tests. Never call this diagnostic from the application build. */
export async function runApprovedBoardMigrations({ env = process.env, Client = pg.Client,
  loadManifest = migrationManifest, verify = verifyStripeBetaRelease,
  migrate = deployPrisma, log = console.log } = {}) {
  let client;
  let phase = 'scope';
  try {
    assertScope(env);
    phase = 'manifest';
    const manifest = await loadManifest(path.join(root, 'prisma/migrations'));
    assertManifest(manifest);
    const connectionString = databaseTarget(env);
    phase = 'connect';
    client = new Client({ connectionString, connectionTimeoutMillis: 10000, query_timeout: 35000 });
    await client.connect();
    // This validates database history, catalog and persisted-data invariants
    // only. It deliberately does NOT validate or activate application flags.
    const databaseOnlyEnv = { VERIFY_STRIPE_BETA_RELEASE: '1', STRIPE_BETA_RELEASE_MODE: 'disabled' };
    phase = 'preflight';
    const before = await verify({ env: databaseOnlyEnv, client, manifest });
    const pending = before?.skipped === false && before.applied === 68 && before.pending === 3 && before.transition === 'board-vendor-68-to-71';
    const complete = before?.skipped === false && before.applied === 71 && before.pending === 0 && !before.transition;
    if (!pending && !complete) throw new Error('Approved starting state required');
    log('BOARD_MIGRATION_DATABASE_PREFLIGHT ' + JSON.stringify({ applied: before.applied, pending: before.pending }));
    if (pending) {
      phase = 'scope';
      assertScope(env);
      phase = 'manifest';
      assertManifest(await loadManifest(path.join(root, 'prisma/migrations')));
      phase = 'migrate';
      await migrate({ env: migrationEnvironment(env, connectionString) });
    }
    phase = 'manifest';
    assertManifest(await loadManifest(path.join(root, 'prisma/migrations')));
    phase = 'postflight';
    const after = await verify({ env: databaseOnlyEnv, client, manifest });
    if (after?.skipped !== false || after.applied !== 71 || after.pending !== 0 || after.transition) throw new Error('Approved final state required');
    log('BOARD_MIGRATION_DATABASE_VERIFIED ' + JSON.stringify({ applied: 71, pending: 0, manifestSha256: approvedManifest }));
    return { applied: 71, pending: 0, migrated: Boolean(pending) };
  } catch {
    // Do not forward raw connection, Prisma, catalog or query errors.
    log('BOARD_MIGRATION_RUNNER_FAILURE_PHASE ' + phase);
    throw new Error('Approved board migration runner failed; no application published');
  } finally {
    if (client) {
      try { await client.end(); } catch { /* Deliberate diagnostic failure remains authoritative. */ }
    }
  }
}

export async function migrationRunnerMain(options) {
  try { await runApprovedBoardMigrations(options); }
  catch { console.log('BOARD_MIGRATION_RUNNER_FAILED'); }
  finally {
    console.log('BOARD_MIGRATION_RUNNER_STOPPED_NO_APPLICATION_PUBLISHED');
    // Successful migrations still fail the build, so Vercel cannot publish it.
    process.exitCode = 1;
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  migrationRunnerMain().catch(() => { process.exitCode = 1; });
}
