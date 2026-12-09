const jwt = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET;

function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";

  if (!header.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authentication required" });
  }

  if (!JWT_SECRET) {
    console.error("JWT_SECRET is not configured");
    return res.status(500).json({ error: "Authentication is not configured" });
  }

  const token = header.slice(7).trim();

  try {
    const decoded = jwt.verify(token, JWT_SECRET, {
      algorithms: ["HS256"],
    });

    if (!decoded.id_number || !decoded.role) {
      return res.status(401).json({ error: "Invalid session token" });
    }

    req.user = {
      id_number: String(decoded.id_number),
      role: String(decoded.role).toLowerCase(),
    };

    req.token = token;

    return next();
  } catch (err) {
    return res.status(401).json({
      error: "Invalid or expired session",
    });
  }
}

function requireRole(...roles) {
  const allowedRoles = roles.map((role) => role.toLowerCase());

  return (req, res, next) => {
    if (
      !req.user ||
      !allowedRoles.includes(String(req.user.role).toLowerCase())
    ) {
      return res.status(403).json({
        error: "Forbidden: insufficient permissions",
      });
    }

    return next();
  };
}

module.exports = { requireAuth, requireRole };