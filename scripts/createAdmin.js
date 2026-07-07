// ===================================================================
// scripts/createAdmin.js — creates or updates an admin login
// Usage: node scripts/createAdmin.js admin@example.com "some-password" "Admin Name"
// ===================================================================
require("dotenv").config();
const bcrypt = require("bcryptjs");
const db = require("../db");

async function main() {
  const [, , email, password, name] = process.argv;
  if (!email || !password) {
    console.error('Usage: node scripts/createAdmin.js <email> <password> ["Name"]');
    process.exit(1);
  }

  const hash = await bcrypt.hash(password, 10);

  const { rows } = await db.query(
    `insert into admins (email, password_hash, name)
     values ($1, $2, $3)
     on conflict (email) do update set password_hash = excluded.password_hash, name = excluded.name
     returning id, email, name`,
    [email.toLowerCase(), hash, name || null]
  );

  console.log("Admin ready:", rows[0]);
  process.exit(0);
}

main().catch((err) => {
  console.error("Failed to create admin:", err.message);
  process.exit(1);
});
