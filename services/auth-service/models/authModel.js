const bcrypt = require("bcryptjs");
const pool = require("../db");

async function initAuthStorage() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS revoked_tokens (
      jti VARCHAR(64) PRIMARY KEY,
      expires_at TIMESTAMP NOT NULL
    )
  `);

  // Replace placeholder passwords from init.sql with a real bcrypt hash for "password"
  const { rows } = await pool.query(
    "SELECT id_number FROM users WHERE password_hash = 'TO_BE_SET'"
  );
  if (rows.length > 0) {
    const hash = await bcrypt.hash("password", 10);
    await pool.query(
      "UPDATE users SET password_hash = $1 WHERE password_hash = 'TO_BE_SET'",
      [hash]
    );
    console.log(`[auth-service] Seeded bcrypt passwords for ${rows.length} users (password: "password")`);
  }
}

async function findUserByIdNumber(idNumber) {
  const { rows } = await pool.query(
    `SELECT id_number, first_name, middle_name, last_name, suffix, email, password_hash, role
     FROM users
     WHERE id_number = $1`,
    [idNumber]
  );
  return rows[0] || null;
}

async function revokeToken(jti, expiresAt) {
  await pool.query(
    `INSERT INTO revoked_tokens (jti, expires_at)
     VALUES ($1, $2)
     ON CONFLICT (jti) DO NOTHING`,
    [jti, expiresAt]
  );
}

async function isTokenRevoked(jti) {
  const { rows } = await pool.query(
    "SELECT 1 FROM revoked_tokens WHERE jti = $1",
    [jti]
  );
  return rows.length > 0;
}

module.exports = {
  initAuthStorage,
  findUserByIdNumber,
  revokeToken,
  isTokenRevoked,
};