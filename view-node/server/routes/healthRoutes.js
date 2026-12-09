const express = require("express");
const net = require("net");

const router = express.Router();
const PROBE_TIMEOUT_MS = 600;

function parseHostPort(address, fallbackHost, fallbackPort) {
  if (!address) return { host: fallbackHost, port: fallbackPort };
  const idx = address.lastIndexOf(":");
  if (idx === -1) return { host: address, port: fallbackPort };
  return {
    host: address.slice(0, idx),
    port: Number(address.slice(idx + 1)) || fallbackPort,
  };
}

function probeTcp(host, port) {
  return new Promise((resolve) => {
    const started = Date.now();
    const socket = new net.Socket();
    let settled = false;

    const done = (up) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve({ up, latency_ms: up ? Date.now() - started : null });
    };

    socket.setTimeout(PROBE_TIMEOUT_MS);
    socket.once("connect", () => done(true));
    socket.once("timeout", () => done(false));
    socket.once("error", () => done(false));
    socket.connect(port, host);
  });
}

// GET /api/health/nodes
router.get("/nodes", async (_req, res) => {
  const targets = [
    { id: "auth", label: "Auth", addr: process.env.AUTH_SERVICE_URL || "localhost:50051", defHost: "localhost", defPort: 50051 },
    { id: "course", label: "Courses", addr: process.env.COURSE_SERVICE_URL || "localhost:50052", defHost: "localhost", defPort: 50052 },
    { id: "enrollment", label: "Enrollment", addr: process.env.ENROLLMENT_SERVICE_URL || "localhost:50053", defHost: "localhost", defPort: 50053 },
    { id: "grades", label: "Grades", addr: process.env.GRADES_SERVICE_URL || "localhost:50054", defHost: "localhost", defPort: 50054 },
    { id: "schedule", label: "Schedule", addr: process.env.SCHEDULE_SERVICE_URL || "localhost:50055", defHost: "localhost", defPort: 50055 },
    { id: "analytics", label: "Analytics", addr: process.env.ANALYTICS_SERVICE_URL || "localhost:50056", defHost: "localhost", defPort: 50056 },
    { id: "db-primary", label: "DB Primary", addr: process.env.DB_PRIMARY_HOST || "postgres:5432", defHost: "postgres", defPort: 5432 },
    { id: "db-replica", label: "DB Replica", addr: process.env.DB_REPLICA_HOST || "postgres-replica:5432", defHost: "postgres-replica", defPort: 5432 },
  ];

  const nodes = await Promise.all(
    targets.map(async (t) => {
      const { host, port } = parseHostPort(t.addr, t.defHost, t.defPort);
      const result = await probeTcp(host, port);
      return {
        id: t.id,
        label: t.label,
        up: result.up,
        latency_ms: result.latency_ms,
      };
    })
  );

  return res.json({
    checked_at: new Date().toISOString(),
    nodes,
  });
});

module.exports = router;
