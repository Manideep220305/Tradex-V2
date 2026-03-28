require('dotenv').config();
const { pool } = require('../config/postgres');

const expectedTables = ['users', 'portfolios', 'orders', 'stock_cache'];

const run = async () => {
  const client = await pool.connect();
  try {
    const tableResult = await client.query(
      `SELECT table_name
       FROM information_schema.tables
       WHERE table_schema = 'public'
         AND table_name = ANY($1::text[])
       ORDER BY table_name`,
      [expectedTables]
    );

    const existingTables = tableResult.rows.map((row) => row.table_name);
    const missingTables = expectedTables.filter((name) => !existingTables.includes(name));

    const enumResult = await client.query(
      `SELECT typname
       FROM pg_type
       WHERE typname = 'order_type'`
    );

    console.log('Existing tables:', existingTables.join(', ') || '(none)');
    console.log('order_type enum:', enumResult.rowCount ? 'present' : 'missing');

    if (missingTables.length > 0 || enumResult.rowCount === 0) {
      console.error('Verification failed.');
      if (missingTables.length > 0) {
        console.error('Missing tables:', missingTables.join(', '));
      }
      if (enumResult.rowCount === 0) {
        console.error('Missing enum: order_type');
      }
      process.exitCode = 1;
      return;
    }

    console.log('Verification passed. Phase 1 schema exists.');
  } catch (error) {
    console.error('Verification failed with error:', error.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
};

run();
