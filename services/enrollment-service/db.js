
 // DATABASE CONNECTION POOL
// Reuses database connections instead of opening a new
// connection every time an enrollment request is received.

const { Pool } = require("pg");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,

  max: 10, // Maximum number of simultaneous connections

  idleTimeoutMillis: 30000, // Close idle connections after 30 seconds

  connectionTimeoutMillis: 3000, // Give up if database doesn't respond in 3 seconds
});

// Handle errors from idle database connections.
pool.on("error", (err) => {
  console.error(
    "[enrollment-service] Postgres pool error:",
    err.message
  );
});

module.exports = pool;
