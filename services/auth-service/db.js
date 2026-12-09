// =====================================================================
// DATABASE CONNECTION: connection pooling + failover to the replica
//
// Connection pooling (bonus #3):
//   Each pool keeps up to 10 connections open and reuses them, instead of
//   opening a new connection for every query.
//
// Redundant database (bonus #1):
//   - Normally every query goes to the PRIMARY (DATABASE_URL).
//   - If the primary can't be reached, the query is retried on the REPLICA
//     (DATABASE_REPLICA_URL), a live read-only copy. Reads keep working.
//   - Writes (INSERT/UPDATE/DELETE) fail on the replica, because it's read-only.
//   - After a failure we skip the primary for a few seconds, so every request
//     doesn't have to wait for the primary to time out first.
//
// Same file in every service. Other files use it exactly like a pg Pool:
//   const db = require("./db");   await db.query("SELECT ...", [params]);
// =====================================================================
const { Pool } = require("pg");

const SERVICE = process.env.SERVICE_NAME || "service";
const SKIP_PRIMARY_MS = 5000; // how long to skip the primary after it fails

function makePool(connectionString, label) {
  const pool = new Pool({
    connectionString,
    max: 10, // at most 10 open connections at a time
    idleTimeoutMillis: 30000, // close connections unused for 30s
    connectionTimeoutMillis: 1000, // give up connecting after 1s (then try the replica)
  });
  // Happens when the database goes down while a connection is idle. Don't crash.
  pool.on("error", (err) => console.error(`[${SERVICE}] ${label} pool error:`, err.message));
  return pool;
}

const primary = makePool(process.env.DATABASE_URL, "primary");
const replica = process.env.DATABASE_REPLICA_URL ? makePool(process.env.DATABASE_REPLICA_URL, "replica") : null;

let skipPrimaryUntil = 0;

// True for errors that mean "the database is unreachable", not "the query is wrong".
function isConnectionError(err) {
  const codes = ["ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "ETIMEDOUT", "ECONNRESET", "EHOSTUNREACH", "57P01", "57P03"];
  return (
    codes.includes(err.code) ||
    /timeout exceeded when trying to connect|Connection terminated|connection closed/i.test(err.message)
  );
}

// Runs fn(pool) on the primary; if the primary is unreachable, runs it on the replica.
async function withFailover(fn) {
  if (Date.now() >= skipPrimaryUntil || !replica) {
    try {
      return await fn(primary);
    } catch (err) {
      if (!replica || !isConnectionError(err)) throw err;
      skipPrimaryUntil = Date.now() + SKIP_PRIMARY_MS;
      console.warn(`[${SERVICE}] Primary database unreachable (${err.code || err.message}). Using the replica.`);
    }
  }
  return fn(replica);
}

module.exports = {
  // Same as pool.query(text, params)
  query: (text, params) => withFailover((pool) => pool.query(text, params)),

  // For transactions: const client = await db.connect(); ... client.release();
  connect: () => withFailover((pool) => pool.connect()),
};
