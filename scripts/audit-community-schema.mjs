import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

// Catalog-only diagnostic. Compare against the same applied migration prefix
// and PostgreSQL major version. Never use this to infer historical SQL bytes.
const tables = ['Community', 'CommunityMembership', 'CommunityStaffAssignment',
  'ProviderCommunityApproval', 'AdminAuditLog', 'ProviderProfile'];
const enums = ['CommunityType', 'CommunityStatus', 'MembershipStatus',
  'CommunityStaffRole', 'StaffAssignmentStatus', 'ProviderAccountStatus',
  'AdminAuditAction', 'AdminAuditTargetType', 'UserRole'];
const routines = ['bundleen_validate_active_staff_assignment',
  'bundleen_protect_manager_membership', 'bundleen_admin_audit_log_is_append_only'];

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') return Object.fromEntries(
    Object.keys(value).sort().map(key => [key, canonical(value[key])]),
  );
  // Preserve SQL whitespace and literal contents: no semantic normalization.
  return value;
}
const digest = value => createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex');
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;

/** The caller supplies a connected, otherwise idle pg client. No application
 * rows, history writes, DDL, or arbitrary identifiers are queried. Only hashes
 * leave this function; definitions remain transient in process memory. */
export async function auditCommunitySchema(client) {
  let begun = false;
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    begun = true;
    await client.query("SET LOCAL lock_timeout='3s'");
    await client.query("SET LOCAL statement_timeout='20s'");
    await client.query('SET LOCAL search_path=pg_catalog,public');

    const categories = {};
    async function collect(category, sql, params = []) {
      const { rows } = await client.query(sql, params);
      // Sort serialized records as well as names; database collation must not
      // change ordering. Missing/extra catalog objects change the category hash.
      const records = rows.map(canonical).sort((a, b) => compare(JSON.stringify(a), JSON.stringify(b)));
      const groups = new Map();
      for (const row of records) {
        const key = row.object;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(row);
      }
      categories[category] = {
        count: records.length,
        sha256: digest(records),
        objects: [...groups].sort(([a], [b]) => compare(a, b))
          .map(([object, records]) => ({ object, sha256: digest(records) })),
      };
    }

    await collect('environment', `SELECT key AS object, value FROM (
      SELECT (current_setting('server_version_num')::integer / 10000)::text AS server_major,
        current_setting('server_encoding') AS encoding, d.datcollate AS collation,
        d.datctype AS character_type
      FROM pg_catalog.pg_database d WHERE d.datname=current_database()
    ) d CROSS JOIN LATERAL jsonb_each_text(to_jsonb(d))`);

    await collect('relations', `SELECT c.relname AS object, c.relkind::text AS kind,
      c.relpersistence::text AS persistence, c.relrowsecurity AS row_security,
      c.relforcerowsecurity AS force_row_security, c.relreplident::text AS replica_identity
      FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND c.relname=ANY($1::text[])`, [tables]);

    await collect('enums', `SELECT t.typname AS object, e.enumlabel AS label,
      e.enumsortorder::text AS position
      FROM pg_catalog.pg_type t JOIN pg_catalog.pg_namespace n ON n.oid=t.typnamespace
      JOIN pg_catalog.pg_enum e ON e.enumtypid=t.oid
      WHERE n.nspname='public' AND t.typname=ANY($1::text[])`, [enums]);

    await collect('columns', `SELECT c.relname||'.'||a.attname AS object,
      a.attnum AS position, pg_catalog.format_type(a.atttypid,a.atttypmod) AS type,
      a.attnotnull AS not_null, a.attidentity::text AS identity,
      a.attgenerated::text AS generated,
      pg_catalog.pg_get_expr(d.adbin,d.adrelid,false) AS default_expression,
      CASE WHEN a.attcollation<>0 THEN cn.nspname||'.'||co.collname ELSE NULL END AS collation
      FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
      JOIN pg_catalog.pg_attribute a ON a.attrelid=c.oid
      LEFT JOIN pg_catalog.pg_attrdef d ON d.adrelid=c.oid AND d.adnum=a.attnum
      LEFT JOIN pg_catalog.pg_collation co ON co.oid=a.attcollation
      LEFT JOIN pg_catalog.pg_namespace cn ON cn.oid=co.collnamespace
      WHERE n.nspname='public' AND c.relname=ANY($1::text[])
        AND a.attnum>0 AND NOT a.attisdropped`, [tables]);

    await collect('constraints', `SELECT c.relname||'.'||k.conname AS object,
      k.contype::text AS type, k.convalidated AS validated,
      k.condeferrable AS deferrable, k.condeferred AS initially_deferred,
      k.connoinherit AS no_inherit,
      pg_catalog.pg_get_constraintdef(k.oid,false) AS definition
      FROM pg_catalog.pg_constraint k JOIN pg_catalog.pg_class c ON c.oid=k.conrelid
      JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND c.relname=ANY($1::text[])`, [tables]);

    await collect('indexes', `SELECT t.relname||'.'||c.relname AS object,
      i.indisvalid AS valid, i.indisready AS ready, i.indislive AS live,
      i.indisunique AS unique, i.indisprimary AS primary_key,
      i.indisexclusion AS exclusion, i.indimmediate AS immediate,
      i.indisreplident AS replica_identity,
      pg_catalog.pg_get_indexdef(i.indexrelid,0,false) AS definition
      FROM pg_catalog.pg_index i JOIN pg_catalog.pg_class t ON t.oid=i.indrelid
      JOIN pg_catalog.pg_namespace n ON n.oid=t.relnamespace
      JOIN pg_catalog.pg_class c ON c.oid=i.indexrelid
      WHERE n.nspname='public' AND t.relname=ANY($1::text[])`, [tables]);

    // Include every effective trigger on the scoped tables, not merely the four
    // original names: additional or disabled guards must affect the fingerprint.
    await collect('triggers', `SELECT c.relname||'.'||CASE WHEN t.tgisinternal
        THEN 'internal.'||COALESCE(k.conname,'unbound')||'.'||p.proname||'.'||t.tgtype::text
        ELSE t.tgname END AS object,
      t.tgenabled::text AS enabled, t.tgisinternal AS internal,
      t.tgtype AS event_type, t.tgattr::text AS update_columns,
      t.tgdeferrable AS deferrable, t.tginitdeferred AS initially_deferred,
      pn.nspname||'.'||p.proname||'('||pg_catalog.pg_get_function_identity_arguments(p.oid)||')' AS routine,
      CASE WHEN t.tgisinternal THEN pg_catalog.pg_get_constraintdef(k.oid,false)
        ELSE pg_catalog.pg_get_triggerdef(t.oid,false) END AS definition
      FROM pg_catalog.pg_trigger t JOIN pg_catalog.pg_class c ON c.oid=t.tgrelid
      JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
      JOIN pg_catalog.pg_proc p ON p.oid=t.tgfoid
      JOIN pg_catalog.pg_namespace pn ON pn.oid=p.pronamespace
      LEFT JOIN pg_catalog.pg_constraint k ON k.oid=t.tgconstraint
      WHERE n.nspname='public' AND c.relname=ANY($1::text[])`, [tables]);

    await collect('functions', `SELECT n.nspname||'.'||p.proname||'('||
      pg_catalog.pg_get_function_identity_arguments(p.oid)||')' AS object,
      l.lanname AS language, p.prosecdef AS security_definer,
      p.proleakproof AS leakproof, p.proisstrict AS strict,
      p.provolatile::text AS volatility, p.proparallel::text AS parallel,
      p.proconfig AS configuration, pg_catalog.pg_get_functiondef(p.oid) AS definition
      FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
      JOIN pg_catalog.pg_language l ON l.oid=p.prolang
      WHERE p.prokind='f' AND ((n.nspname='public' AND p.proname=ANY($1::text[]))
        OR EXISTS (SELECT 1 FROM pg_catalog.pg_trigger t
          JOIN pg_catalog.pg_class c ON c.oid=t.tgrelid
          JOIN pg_catalog.pg_namespace tn ON tn.oid=c.relnamespace
          WHERE t.tgfoid=p.oid AND NOT t.tgisinternal
            AND tn.nspname='public' AND c.relname=ANY($2::text[])))`, [routines, tables]);

    return { format: 'community-schema-v1', scopeSha256: digest({ schema: 'public', tables, enums, routines }),
      sha256: digest(categories), categories };
  } finally {
    if (begun) await client.query('ROLLBACK');
  }
}

async function main() {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 10000, query_timeout: 30000 });
  try {
    if (!process.env.DATABASE_URL) throw new Error('unavailable');
    await client.connect();
    const result = await auditCommunitySchema(client);
    console.log('COMMUNITY_SCHEMA_SUMMARY ' + JSON.stringify({ format: result.format, scopeSha256: result.scopeSha256, sha256: result.sha256 }));
    for (const [category, data] of Object.entries(result.categories)) {
      console.log('COMMUNITY_SCHEMA_CATEGORY ' + JSON.stringify({ category, count: data.count, sha256: data.sha256 }));
      for (const object of data.objects) console.log('COMMUNITY_SCHEMA_OBJECT ' + JSON.stringify({ category, ...object }));
    }
  } catch {
    console.log('COMMUNITY_SCHEMA_AUDIT_FAILED');
  } finally {
    // Fail the build even after a successful audit. No deployment may publish.
    process.exitCode = 1;
    await client.end();
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(() => { console.log('COMMUNITY_SCHEMA_AUDIT_FAILED'); process.exitCode = 1; });
}
