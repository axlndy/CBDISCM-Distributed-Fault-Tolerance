const path = require("path");
const grpc = require("@grpc/grpc-js");
const protoLoader = require("@grpc/proto-loader");

const protoPath = path.resolve(__dirname, "..", "..", "..", "proto", "grades.proto");
const packageDef = protoLoader.loadSync(protoPath, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

const gradesProto = grpc.loadPackageDefinition(packageDef).grades;
const GRADES_SERVICE_URL = process.env.GRADES_SERVICE_URL || "localhost:50054";

const gradesClient = new gradesProto.GradesService(
  GRADES_SERVICE_URL,
  grpc.credentials.createInsecure()
);

module.exports = gradesClient;
