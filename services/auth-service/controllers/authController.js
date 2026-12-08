const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const grpc = require("@grpc/grpc-js");
const authModel = require("../models/authModel");

const JWT_SECRET = process.env.JWT_SECRET || "dev-super-secret-change-me";
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "8h";

function toProtoUser(row) {
  return {
    id_number: row.id_number,
    first_name: row.first_name,
    middle_name: row.middle_name || "",
    last_name: row.last_name,
    suffix: row.suffix || "",
    email: row.email || "",
    role: row.role,
  };
}

async function login(call, callback) {
  try {
    const { id_number, password } = call.request;
    if (!id_number || !password) {
      return callback({
        code: grpc.status.INVALID_ARGUMENT,
        message: "ID number and password are required.",
      });
    }

    const user = await authModel.findUserByIdNumber(id_number.trim());
    if (!user) {
      return callback({
        code: grpc.status.UNAUTHENTICATED,
        message: "Invalid ID number or password.",
      });
    }

    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return callback({
        code: grpc.status.UNAUTHENTICATED,
        message: "Invalid ID number or password.",
      });
    }

    const jti = crypto.randomUUID();
    const payload = {
      id_number: user.id_number,
      first_name: user.first_name,
      middle_name: user.middle_name || null,
      last_name: user.last_name,
      suffix: user.suffix || null,
      email: user.email,
      role: user.role,
    };

    const token = jwt.sign(payload, JWT_SECRET, {
      expiresIn: JWT_EXPIRES_IN,
      jwtid: jti,
    });

    return callback(null, { token, user: toProtoUser(user) });
  } catch (err) {
    console.error("[auth-service] Login error:", err);
    return callback({
      code: grpc.status.INTERNAL,
      message: "Authentication failed.",
    });
  }
}

async function logout(call, callback) {
  try {
    const { token } = call.request;
    if (!token) {
      return callback({
        code: grpc.status.INVALID_ARGUMENT,
        message: "Token is required.",
      });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    if (decoded.jti) {
      const expiresAt = decoded.exp
        ? new Date(decoded.exp * 1000)
        : new Date(Date.now() + 8 * 60 * 60 * 1000);
      await authModel.revokeToken(decoded.jti, expiresAt);
    }

    return callback(null, { ok: true });
  } catch (err) {
    // Expired or malformed tokens are already invalid
    if (err.name === "TokenExpiredError" || err.name === "JsonWebTokenError") {
      return callback(null, { ok: true });
    }
    console.error("[auth-service] Logout error:", err);
    return callback({
      code: grpc.status.INTERNAL,
      message: "Logout failed.",
    });
  }
}

async function verifyToken(call, callback) {
  try {
    const { token } = call.request;
    if (!token) {
      return callback(null, { valid: false });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    if (decoded.jti && (await authModel.isTokenRevoked(decoded.jti))) {
      return callback(null, { valid: false });
    }

    return callback(null, {
      valid: true,
      user: toProtoUser(decoded),
    });
  } catch (err) {
    return callback(null, { valid: false });
  }
}

module.exports = { login, logout, verifyToken };