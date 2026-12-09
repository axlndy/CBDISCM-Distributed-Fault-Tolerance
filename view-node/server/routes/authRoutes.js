const express = require("express");
const authClient = require("../grpc-clients/authClient");
const { callService, toHttpError } = require("../grpc-clients/callService");
const { getBearerToken } = require("../middleware/requireAuth");

const router = express.Router();

// POST /api/auth/login
router.post("/login", async (req, res) => {
  const { id_number, password } = req.body || {};
  if (!id_number || !password) {
    return res.status(400).json({ error: "id_number and password are required." });
  }

  try {
    const response = await callService(authClient, "Login", {
      id_number: String(id_number),
      password: String(password),
    });
    if (!response.token || !response.user) {
      return res.status(502).json({ error: "Auth service returned an invalid login response." });
    }
    return res.json({ token: response.token, user: response.user });
  } catch (err) {
    console.error("[view-node] Login failed:", err.code, err.details);
    const { status, body } = toHttpError(err, "Auth service");
    return res.status(status).json(body);
  }
});

// POST /api/auth/logout
// The auth node owns token revocation. The frontend should also clear its local token.
router.post("/logout", async (req, res) => {
  const token = getBearerToken(req);
  if (!token) return res.status(401).json({ error: "A bearer token is required to log out." });

  try {
    const response = await callService(authClient, "Logout", { token });
    return res.json({ ok: response.ok === true });
  } catch (err) {
    console.error("[view-node] Logout failed:", err.code, err.details);
    const { status, body } = toHttpError(err, "Auth service");
    return res.status(status).json(body);
  }
});

module.exports = router;