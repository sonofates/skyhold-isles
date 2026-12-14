// npm run telemetry:report [-- skyhold-demo-4] with a read-only analyst login.
import process from 'node:process';
import { pathToFileURL } from 'node:url';
import { table, log } from 'node:console';
import { Pool } from 'pg';

export async function report(pool, revision = null) {
  const base = `with battles as (
    select edition, revision, mode, island, outcome, wave, device, first_leak, leaks
    from skyhold.battle_events where ($1::text is null or revision=$1)
  )`;
  const group = 'edition, revision, mode, island';
  const loss = `count(*)::int as plays, count(*) filter(where outcome='lost')::int as losses,
    round(100*avg((outcome='lost')::int),2)::float as loss_pct`;
  const query = async sql => (await pool.query(base + sql, [revision])).rows;
  return {
    islands: await query(`select ${group}, ${loss} from battles group by 1,2,3,4 order by 1,2,3,4`),
    lossWaves: await query(`select ${group}, wave, count(*)::int as losses,
      round(100*count(*)/sum(count(*)) over(partition by ${group}),2)::float as pct_of_losses
      from battles where outcome='lost' group by 1,2,3,4,5 order by 1,2,3,4,5`),
    mostCommonLeaks: await query(`, ranked as (
      select ${group}, e.key as enemy, sum(e.value::int)::int as leaks,
        count(*) filter(where first_leak=e.key)::int as first_in_battles,
        dense_rank() over(partition by ${group} order by sum(e.value::int) desc) as pos
      from battles cross join lateral jsonb_each_text(leaks) e
      group by 1,2,3,4,5
    ) select ${group}, enemy, leaks, first_in_battles from ranked where pos=1 order by 1,2,3,4,5`),
    byDevice: await query(`select edition,revision,mode,device, ${loss}
      from battles group by 1,2,3,4 order by 1,2,3,4`),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const connectionString = process.env.SKYHOLD_ANALYTICS_URL;
  if (!connectionString) throw new Error('Set SKYHOLD_ANALYTICS_URL for the skyhold_analyst login');
  const db = new Pool({ connectionString, max: 1, ssl: { rejectUnauthorized: true }, statement_timeout: 30000 });
  try {
    for (const [key, rows] of Object.entries(await report(db, process.argv[2]))) {
      log(key);
      table(rows);
    }
  } finally { await db.end(); }
}
