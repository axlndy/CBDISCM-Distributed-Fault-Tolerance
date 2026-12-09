const { Pool } = require("pg");

const SERVICE = process.env.SERVICE_NAME || "analytics-service";
const SKIP_PRIMARY_MS = 5000;

function makePool(connectionString, label) {
  const pool = new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 1000,
  });
  pool.on("error", (err) => console.error(`[${SERVICE}] ${label} pool error:`, err.message));
  return pool;
}

const primary = makePool(process.env.DATABASE_URL, "primary");
const replica = process.env.DATABASE_REPLICA_URL ? makePool(process.env.DATABASE_REPLICA_URL, "replica") : null;

let skipPrimaryUntil = 0;

function isConnectionError(err) {
  const codes = ["ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "ETIMEDOUT", "ECONNRESET", "EHOSTUNREACH", "57P01", "57P03"];
  return (
    codes.includes(err.code) ||
    /timeout exceeded when trying to connect|Connection terminated|connection closed/i.test(err.message)
  );
}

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
  query: (text, params) => withFailover((pool) => pool.query(text, params)),
  connect: () => withFailover((pool) => pool.connect()),
};
