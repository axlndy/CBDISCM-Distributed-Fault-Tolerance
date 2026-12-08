const path = require("path");
const grpc = require("@grpc/grpc-js");
const protoLoader = require("@grpc/proto-loader");

const protoPath = path.resolve(__dirname, "..", "..", "..", "proto", "auth.proto");
const packageDef = protoLoader.loadSync(protoPath, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

const authProto = grpc.loadPackageDefinition(packageDef).auth;
const AUTH_SERVICE_URL = process.env.AUTH_SERVICE_URL || "localhost:50051";

const authClient = new authProto.AuthService(
  AUTH_SERVICE_URL,
  grpc.credentials.createInsecure()
);

module.exports = authClient;