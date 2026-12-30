const fs = require('node:fs/promises');
const path = require('node:path');
const { Pool } = require('pg');

const MIGRATION_LOCK_ID = 764326921;

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required');
  }

  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: /render\.com|amazonaws\.com/.test(process.env.DATABASE_URL)
      ? { rejectUnauthorized: false }
      : false,
  });
  const client = await pool.connect();
  let migrationLockAcquired = false;

  try {
    await client.query('SELECT pg_advisory_lock($1)', [MIGRATION_LOCK_ID]);
    migrationLockAcquired = true;

    await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      name TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);

    const directory = path.join(process.cwd(), 'migrations');
    const files = (await fs.readdir(directory)).filter((name) => name.endsWith('.sql')).sort();

    for (const name of files) {
      const applied = await client.query('SELECT 1 FROM schema_migrations WHERE name = $1', [name]);
      if (applied.rowCount) continue;

      const sql = await fs.readFile(path.join(directory, name), 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(sql);
        if(name==='013_cop_catalog.sql'){
          const {rows:[counts]}=await client.query(`SELECT count(*) AS total,
            count(*) FILTER(WHERE b.price_cop>0 AND b.price_cop=p.price_cop) AS preserved,
            count(*) FILTER(WHERE coalesce(b.price_cop,0)<=0 AND p.price_cop>0) AS converted,
            count(*) FILTER(WHERE coalesce(p.price_cop,0)<=0) AS missing,
            count(*) FILTER(WHERE p.fixed_cop AND p.price_cop>0) AS fixed,
            (SELECT usd_to_cop FROM exchange_rates ORDER BY id DESC LIMIT 1) AS rate
            FROM products p JOIN catalog_prices_before_cop b USING(id)`);
          console.log('Catalog-COP',JSON.stringify(counts));
        }
        await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
        await client.query('COMMIT');
        process.stdout.write(`Applied ${name}\n`);
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    }
  } finally {
    if (migrationLockAcquired) {
      await client.query('SELECT pg_advisory_unlock($1)', [MIGRATION_LOCK_ID]);
    }
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
