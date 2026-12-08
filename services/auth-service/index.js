require("dotenv").config();
const grpc = require("@grpc/grpc-js");
const { loadAuthProto } = require("./loadProto");
const authController = require("./controllers/authController");
const { initAuthStorage } = require("./models/authModel");

async function start() {
  await initAuthStorage();

  const authProto = loadAuthProto();
  const server = new grpc.Server();

  server.addService(authProto.AuthService.service, {
    Login: authController.login,
    Logout: authController.logout,
    VerifyToken: authController.verifyToken,
  });

  const PORT = process.env.PORT || 50051;
  server.bindAsync(
    `0.0.0.0:${PORT}`,
    grpc.ServerCredentials.createInsecure(),
    (err, boundPort) => {
      if (err) {
        console.error("[auth-service] Failed to bind:", err);
        process.exit(1);
      }
      console.log(`[auth-service] gRPC server listening on port ${boundPort}`);
    }
  );
}

start().catch((err) => {
  console.error("[auth-service] Startup error:", err);
  process.exit(1);
});