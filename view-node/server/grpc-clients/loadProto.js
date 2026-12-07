// Loads a .proto file so Node can use it as a gRPC service definition.
// Used by both the services (servers) and the gateway (client).
const path = require("path");
const grpc = require("@grpc/grpc-js");
const protoLoader = require("@grpc/proto-loader");

// In Docker the proto folder is copied to /app/proto; locally it's ../../proto
const PROTO_DIR = process.env.PROTO_DIR || path.resolve(__dirname, "..", "..", "..", "proto");

function loadProto(fileName, packageName) {
  const definition = protoLoader.loadSync(path.join(PROTO_DIR, fileName), {
    keepCase: true, // keep snake_case field names exactly as in the .proto
    longs: Number,
    enums: String,
    defaults: true, // fill in 0 / "" / false instead of leaving fields missing
    oneofs: true,
  });
  return grpc.loadPackageDefinition(definition)[packageName];
}

module.exports = { loadProto, grpc };
