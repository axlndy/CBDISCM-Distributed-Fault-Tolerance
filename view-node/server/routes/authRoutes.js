const express = require("express");
const grpc = require("@grpc/grpc-js");
const jwt = require("jsonwebtoken");
const authClient = require("../grpc-clients/authClient");

const router = express.Router();
const GRPC_DEADLINE_MS = Number(process.env.GRPC_DEADLINE_MS) || 2000;
const JWT_SECRET = process.env.JWT_SECRET || "dev-super-secret-change-me";

function callAuth(method, request) {
  return new Promise((resolve, reject) => {
    const deadline = new Date(Date.now() + GRPC_DEADLINE_MS);
    authClient[method](request, { deadline }, (err, response) => {
      if (err) return reject(err);
      resolve(response);
    });
  });
}

function isServiceDown(err) {
  return (
    err.code === grpc.status.UNAVAILABLE ||
    err.code === grpc.status.DEADLINE_EXCEEDED
  );
}

function extractToken(req) {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) {
    return header.slice(7).trim();
  }
  return null;
}

function normalizeUser(user) {
  return {
    id_number: user.id_number,
    first_name: user.first_name,
    middle_name: user.middle_name || null,
    last_name: user.last_name,
    suffix: user.suffix || null,
    role: user.role,
  };
}

// POST /api/auth/login -> { token, user }
router.post("/login", async (req, res) => {
  try {
    const { id_number, password } = req.body || {};
    const result = await callAuth("Login", {
      id_number: String(id_number || ""),
      password: String(password || ""),
    });
    return res.json({
      token: result.token,
      user: normalizeUser(result.user),
    });
  } catch (err) {
    if (isServiceDown(err)) {
      return res.status(503).json({ error: "Auth service is currently unavailable" });
    }
    if (err.code === grpc.status.UNAUTHENTICATED) {
      return res.status(401).json({ error: err.details || "Invalid ID number or password" });
    }
    if (err.code === grpc.status.INVALID_ARGUMENT) {
      return res.status(400).json({ error: err.details || "Missing credentials" });
    }
    console.error("[view-node] Login error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/auth/me -> user
router.get("/me", async (req, res) => {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({ error: "Not authenticated" });
  }

  try {
    const result = await callAuth("VerifyToken", { token });
    if (!result.valid || !result.user) {
      return res.status(401).json({ error: "Invalid or expired session" });
    }
    return res.json(normalizeUser(result.user));
  } catch (err) {
    // Fault tolerance: if Auth node is down, verify JWT statelessly so logged-in users keep working
    if (isServiceDown(err)) {
      try {
        const decoded = jwt.verify(token, JWT_SECRET);
        return res.json(normalizeUser(decoded));
      } catch {
        return res.status(401).json({ error: "Invalid or expired session" });
      }
    }
    console.error("[view-node] VerifyToken error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/auth/logout -> { ok: true }
router.post("/logout", async (req, res) => {
  const token = extractToken(req);
  if (!token) {
    return res.json({ ok: true });
  }

  try {
    const result = await callAuth("Logout", { token });
    return res.json({ ok: Boolean(result.ok) });
  } catch (err) {
    if (isServiceDown(err)) {
      return res.status(503).json({ error: "Auth service is currently unavailable" });
    }
    console.error("[view-node] Logout error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

module.exports = router;