const path = require("path");
const grpc = require("@grpc/grpc-js");
const protoLoader = require("@grpc/proto-loader");

function loadGradesProto() {
  const protoPath = path.resolve(__dirname, "..", "..", "proto", "grades.proto");
  const packageDef = protoLoader.loadSync(protoPath, {
    keepCase: true,
    longs: String,
    enums: String,
    defaults: true,
    oneofs: true,
  });
  return grpc.loadPackageDefinition(packageDef).grades;
}

module.exports = { loadGradesProto };
