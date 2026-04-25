const { Pool } = require('pg');

const databaseUrl = (process.env.DATABASE_URL || '').replace(/\r?\n/g, '').trim();

if (!databaseUrl) {
  throw new Error('DATABASE_URL is not set in environment variables.');
}

const databaseUrlLower = databaseUrl.toLowerCase();
const usesSupabase = databaseUrlLower.includes('supabase.co') || databaseUrlLower.includes('supabase.com');
const dbSslSetting = (process.env.DB_SSL || '').trim().toLowerCase();
const explicitDisableSsl = ['0', 'false', 'no', 'disable'].includes(dbSslSetting);
const explicitEnableSsl = ['1', 'true', 'yes', 'require'].includes(dbSslSetting);
const shouldUseSsl = explicitDisableSsl ? false : explicitEnableSsl ? true : usesSupabase;

const pool = new Pool({
  connectionString: databaseUrl,
  // Most hosted Postgres providers (including Supabase pooler hosts) require SSL.
  ssl: shouldUseSsl ? { rejectUnauthorized: false } : false,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

const testPostgresConnection = async () => {
  const client = await pool.connect();
  try {
    const result = await client.query('SELECT NOW() AS current_time');
    return result.rows[0];
  } finally {
    client.release();
  }
};

module.exports = {
  pool,
  testPostgresConnection,
};
