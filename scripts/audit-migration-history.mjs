import pg from 'pg';
import { migrationManifest } from './verify-stripe-beta-release.mjs';

// Explicitly approved diagnostic; never applies migrations or publishes a build.
const client = new pg.Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10000, query_timeout: 30000 });
try {
  await client.connect();
  await client.query('BEGIN READ ONLY');
  await client.query("SET LOCAL statement_timeout='20s'");
  const manifest = await migrationManifest('prisma/migrations');
  const { rows } = await client.query('SELECT migration_name, checksum, finished_at, rolled_back_at, applied_steps_count FROM "_prisma_migrations" ORDER BY started_at');
  for (const row of rows.filter(row => manifest.has(row.migration_name))) {
    console.log('SCHEMA_AUDIT_HISTORY ' + JSON.stringify({
      migration: row.migration_name,
      checksum: /^[a-f0-9]{64}$/.test(row.checksum) ? row.checksum : 'invalid',
      expected: manifest.get(row.migration_name),
      finished: Boolean(row.finished_at), rolledBack: Boolean(row.rolled_back_at), steps: Number(row.applied_steps_count),
    }));
  }
  console.log('SCHEMA_AUDIT_UNKNOWN ' + rows.filter(row => !manifest.has(row.migration_name)).length);
  await client.query('ROLLBACK');
} catch {
  console.log('SCHEMA_AUDIT_FAILED');
} finally {
  await client.end();
  process.exitCode = 1;
}
