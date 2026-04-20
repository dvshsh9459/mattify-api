const { Pool } = require('pg')

const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'mattify',
  password: 'admin',
  port: 5432
})

let initialized = false

const ensureSchema = async () => {
  if (initialized) return
  const client = await pool.connect()
  try {
    // Ensure a minimal `user` table exists for the app
    await client.query(`
      CREATE TABLE IF NOT EXISTS "user" (
        id SERIAL PRIMARY KEY,
        contact_no VARCHAR(30) UNIQUE,
        name VARCHAR(255),
        email VARCHAR(255),
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );
    `)
  } finally {
    client.release()
  }
  initialized = true
}

const connectPostgresDb = async () => {
  await ensureSchema()
  return pool
}

module.exports = { connectPostgresDb }