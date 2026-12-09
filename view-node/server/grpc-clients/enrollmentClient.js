const path = require("path");
const grpc = require("@grpc/grpc-js");
const protoLoader = require("@grpc/proto-loader");

const protoPath = path.resolve(__dirname, "..", "..", "..", "proto", "enrollment.proto");
const packageDef = protoLoader.loadSync(protoPath, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

const enrollmentProto = grpc.loadPackageDefinition(packageDef).enrollment;
const ENROLLMENT_SERVICE_URL = process.env.ENROLLMENT_SERVICE_URL || "localhost:50053";

const enrollmentClient = new enrollmentProto.EnrollmentService(
  ENROLLMENT_SERVICE_URL,
  grpc.credentials.createInsecure()
);

module.exports = enrollmentClient;
