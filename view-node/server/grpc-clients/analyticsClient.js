const path = require("path");
const grpc = require("@grpc/grpc-js");
const protoLoader = require("@grpc/proto-loader");

const protoPath = path.resolve(__dirname, "..", "..", "..", "proto", "analytics.proto");
const packageDef = protoLoader.loadSync(protoPath, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

const analyticsProto = grpc.loadPackageDefinition(packageDef).analytics;
const ANALYTICS_SERVICE_URL = process.env.ANALYTICS_SERVICE_URL || "localhost:50056";

const analyticsClient = new analyticsProto.AnalyticsService(
  ANALYTICS_SERVICE_URL,
  grpc.credentials.createInsecure()
);

module.exports = analyticsClient;
