import { Pool } from 'pg';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';

// Deliberately no environment fallback or network database overrides.
export const secret = randomBytes(32).toString('hex');
const connectionString = 'postgresql://postgres@127.0.0.1:5432/skyhold_test';
export function localAnalyst() {
  return new Pool({ connectionString, options: '-c role=skyhold_analyst' });
}
export async function localPool() {
  const admin = new Pool({ connectionString });
  try {
    const {
      rows: [db],
    } = await admin.query(
      "select current_database() db,inet_server_addr()::text ip,to_regclass('skyhold.attempts') existing,to_regclass('skyhold.invite_names') labels,to_regclass('skyhold.battle_events') battles",
    );
    assert.equal(db.db, 'skyhold_test');
    assert.match(db.ip, /^127\.0\.0\.1/);
    if (!db.existing)
      await admin.query(await readFile('supabase/migrations/20261214000100_skyhold.sql', 'utf8'));
    if (!db.labels)
      await admin.query(await readFile('supabase/migrations/20261214000200_invite_names.sql', 'utf8'));
    if (!db.battles)
      await admin.query(await readFile('supabase/migrations/20261215000100_battle_events.sql', 'utf8'));
  } finally {
    await admin.end();
  }
  const pool = new Pool({ connectionString, options: '-c role=skyhold_service' });
  assert.equal((await pool.query('select current_user')).rows[0].current_user, 'skyhold_service');
  return pool;
}
