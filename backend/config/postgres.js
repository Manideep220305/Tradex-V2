const { Pool } = require('pg');

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error('DATABASE_URL is not set in environment variables.');
}

const usesSupabase = databaseUrl.includes('supabase.co');

const pool = new Pool({
  connectionString: databaseUrl,
  // Supabase requires SSL for hosted connections.
  ssl: usesSupabase ? { rejectUnauthorized: false } : false,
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
