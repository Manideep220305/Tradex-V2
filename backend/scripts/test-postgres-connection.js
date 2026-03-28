require('dotenv').config();
const { testPostgresConnection, pool } = require('../config/postgres');

const run = async () => {
  try {
    const row = await testPostgresConnection();
    console.log('Postgres connection successful. DB time:', row.current_time);
  } catch (error) {
    console.error('Postgres connection failed:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
};

run();
