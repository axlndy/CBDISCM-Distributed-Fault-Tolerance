// Database connection POOL (bonus: connection pooling).
// Instead of opening a new connection for every query, the pool keeps a few
// connections open and reuses them. Much faster, and it limits DB load.
const { Pool } = require("pg");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL, // set in .env or docker-compose.yml
  max: 10, // at most 10 open connections at the same time
  idleTimeoutMillis: 30000, // close a connection after 30s of not being used
  connectionTimeoutMillis: 3000, // give up if the DB doesn't answer in 3s
});

pool.on("error", (err) => {
  // Happens if the DB goes down while a connection is idle. Don't crash the service.
  console.error("[course-service] Postgres pool error:", err.message);
});

module.exports = pool;
