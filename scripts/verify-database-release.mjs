import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { migrationManifest, verifyStripeBetaRelease } from './verify-stripe-beta-release.mjs';

// Independent of Stripe credentials or feature flags. Never read application
// payloads into logs; the existing verifier checks history and scoped catalog.
async function main() {
  const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!connectionString) throw new Error('Database connection is unavailable');
  const manifest = await migrationManifest(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../prisma/migrations'));
  const client = new pg.Client({ connectionString, connectionTimeoutMillis: 10000, query_timeout: 35000 });
  try {
    await client.connect();
    const result = await verifyStripeBetaRelease({ client, manifest, databaseOnly: true });
    if (process.argv.includes('--postflight') && result.pending !== 0) throw new Error('Postflight found unapplied migrations');
    console.log(`Database release verification passed: ${result.applied} applied, ${result.pending} pending migrations`);
  } finally { await client.end(); }
}
main().catch(() => {
  console.error('Database release verification failed. Publication blocked; credentials and database details suppressed.');
  process.exitCode = 1;
});
