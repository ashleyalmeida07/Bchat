const { Pool } = require('pg');

const NEON_DB_URL =
  process.env.NEON_DB ||
  'postgresql://neondb_owner:npg_gKDVt5Xp7CQY@ep-winter-tree-angv6fnl-pooler.c-6.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require';

const pool = new Pool({
  connectionString: NEON_DB_URL,
  ssl: { rejectUnauthorized: false },
});

/**
 * Creates the `chats` table in NeonDB if it does not already exist.
 * Call this once on app startup.
 */
async function initDB() {
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS chats (
        id        SERIAL PRIMARY KEY,
        time      TIMESTAMPTZ,
        "user"    TEXT,
        room      TEXT,
        data      TEXT,
        type      TEXT,
        broadcast INTEGER DEFAULT 0,
        unicast   BOOLEAN DEFAULT FALSE,
        to_user   TEXT
      );
    `);
    console.log('NeonDB: chats table ready');
  } finally {
    client.release();
  }
}

module.exports = { pool, initDB };
