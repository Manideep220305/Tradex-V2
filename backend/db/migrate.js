const fs = require('fs');
const path = require('path');
require('dotenv').config();
const { pool } = require('../config/postgres');

const migrationsDir = path.join(__dirname, '..', 'sql');

const getSqlFiles = () => {
  return fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith('.sql'))
    .sort();
};

const run = async () => {
  const client = await pool.connect();
  try {
    const sqlFiles = getSqlFiles();

    if (sqlFiles.length === 0) {
      console.log('No SQL migration files found.');
      return;
    }

    for (const file of sqlFiles) {
      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
      console.log(`Running migration: ${file}`);
      await client.query(sql);
    }

    console.log('Postgres migration completed successfully.');
  } catch (error) {
    console.error('Postgres migration failed:', error.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
};

run();
