/**
 * Proves the entity_isolation RLS policies (see the entity_row_level_security
 * migration) actually block cross-entity reads, using a genuine non-superuser
 * Postgres role — which local `prisma dev` can't do (see prisma/README.md).
 * Runs in CI against a real `postgres:16` service container. Exits non-zero
 * on any failed assertion so a regression here fails the build, not just a
 * silent gap in coverage.
 */
import 'dotenv/config';
import { Client } from 'pg';

const adminUrl: string = (() => {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('DATABASE_URL is not set');
    process.exit(1);
  }
  return url;
})();

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`FAIL: ${message}`);
    process.exitCode = 1;
  } else {
    console.log(`OK:   ${message}`);
  }
}

async function main() {
  const admin = new Client({ connectionString: adminUrl });
  await admin.connect();

  await admin.query(
    "DO $$ BEGIN CREATE ROLE hcm_rls_check LOGIN PASSWORD 'hcm_rls_check'; EXCEPTION WHEN duplicate_object THEN NULL; END $$;",
  );
  await admin.query(
    'GRANT SELECT, INSERT, DELETE ON legal_entities, org_units, leave_types TO hcm_rls_check',
  );

  const e1 = await admin.query(
    'INSERT INTO legal_entities (id, code, name, "updatedAt") VALUES (gen_random_uuid(), $1, $1, now()) RETURNING id',
    ['RLS-CHECK-1'],
  );
  const e2 = await admin.query(
    'INSERT INTO legal_entities (id, code, name, "updatedAt") VALUES (gen_random_uuid(), $1, $1, now()) RETURNING id',
    ['RLS-CHECK-2'],
  );
  const e1id: string = e1.rows[0].id;
  const e2id: string = e2.rows[0].id;

  await admin.query(
    'INSERT INTO org_units (id, entity_id, name, code, "updatedAt") VALUES (gen_random_uuid(), $1, $2, $2, now())',
    [e1id, 'HQ'],
  );
  await admin.query(
    'INSERT INTO org_units (id, entity_id, name, code, "updatedAt") VALUES (gen_random_uuid(), $1, $2, $2, now())',
    [e2id, 'HQ'],
  );
  await admin.query(
    'INSERT INTO leave_types (id, entity_id, code, name, "updatedAt") VALUES (gen_random_uuid(), $1, $2, $2, now())',
    [e1id, 'ANNUAL'],
  );
  await admin.query(
    'INSERT INTO leave_types (id, entity_id, code, name, "updatedAt") VALUES (gen_random_uuid(), $1, $2, $2, now())',
    [e2id, 'ANNUAL'],
  );

  const appUrl = new URL(adminUrl);
  appUrl.username = 'hcm_rls_check';
  appUrl.password = 'hcm_rls_check';
  const app = new Client({ connectionString: appUrl.toString() });
  await app.connect();

  const noContext = await app.query('SELECT count(*) FROM org_units');
  assert(noContext.rows[0].count === '0', 'org_units: no rows visible with no entity context set (fail closed)');

  const noContextLeaveTypes = await app.query('SELECT count(*) FROM leave_types');
  assert(
    noContextLeaveTypes.rows[0].count === '0',
    'leave_types (Phase 2): no rows visible with no entity context set (fail closed)',
  );

  await app.query('BEGIN');
  await app.query("SELECT set_config('app.current_entity_id', $1, true)", [e1id]);
  const scoped = await app.query('SELECT entity_id FROM org_units');
  assert(
    scoped.rows.length === 1 && scoped.rows[0].entity_id === e1id,
    'org_units: exactly the scoped entity\'s row is visible when app.current_entity_id is set',
  );
  const scopedLeaveTypes = await app.query('SELECT entity_id FROM leave_types');
  assert(
    scopedLeaveTypes.rows.length === 1 && scopedLeaveTypes.rows[0].entity_id === e1id,
    'leave_types (Phase 2): exactly the scoped entity\'s row is visible when app.current_entity_id is set',
  );
  await app.query('COMMIT');

  await app.end();

  await admin.query('DELETE FROM leave_types WHERE entity_id IN ($1, $2)', [e1id, e2id]);
  await admin.query('DELETE FROM org_units WHERE entity_id IN ($1, $2)', [e1id, e2id]);
  await admin.query('DELETE FROM legal_entities WHERE id IN ($1, $2)', [e1id, e2id]);
  await admin.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
