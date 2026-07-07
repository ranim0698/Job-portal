// ===================================================================
// db.js — PostgreSQL connection pool
// Uses the CONNECTION_URL environment variable, e.g. your Supabase
// "Connection string" from Project Settings → Database → Connection string.
//   postgresql://postgres:[YOUR-PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres
// ===================================================================

require("dotenv").config();
const { Pool } = require("pg");

if (!process.env.CONNECTION_URL) {
  throw new Error("Missing CONNECTION_URL environment variable. Set it in your .env file.");
}

const pool = new Pool({
  connectionString: process.env.CONNECTION_URL,
  ssl: { rejectUnauthorized: false }, // required for Supabase Postgres

});

  console.log("database connection established successfully")

pool.on("error", (err) => {
  console.error("Unexpected PostgreSQL client error", err);
});

// Simple helper for one-off queries: db.query('SELECT * FROM jobs WHERE id = $1', [id])
async function query(text, params) {
  return pool.query(text, params);
}

// Use when you need a single client for a transaction:
//   const client = await db.getClient();
//   try { await client.query('BEGIN'); ... await client.query('COMMIT'); }
//   finally { client.release(); }
async function getClient() {
  return pool.connect();
}

module.exports = { pool, query, getClient };
