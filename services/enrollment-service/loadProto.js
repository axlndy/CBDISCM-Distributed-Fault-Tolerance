
// Loads a .proto file so Node can use it as a gRPC service definition.
const path = require("path");
const grpc = require("@grpc/grpc-js");
const protoLoader = require("@grpc/proto-loader");

// In Docker, the shared proto folder is copied to /app/proto.
// Locally, it is located at ../../proto.
const PROTO_DIR =
  process.env.PROTO_DIR ||
  path.resolve(__dirname, "..", "..", "proto");

function loadProto(fileName, packageName) {
  const definition = protoLoader.loadSync(
    path.join(PROTO_DIR, fileName),
    {
      keepCase: true,
      longs: Number,
      enums: String,
      defaults: true,
      oneofs: true,
    }
  );

  return grpc.loadPackageDefinition(definition)[packageName];
}

module.exports = { loadProto, grpc };
