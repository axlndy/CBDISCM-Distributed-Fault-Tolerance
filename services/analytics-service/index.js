require("dotenv").config();
const grpc = require("@grpc/grpc-js");
const { loadAnalyticsProto } = require("./loadProto");
const analyticsController = require("./controllers/analyticsController");

const analyticsProto = loadAnalyticsProto();
const server = new grpc.Server();

server.addService(analyticsProto.AnalyticsService.service, {
  GetStudentAnalytics: analyticsController.getStudentAnalytics,
  GetFacultyAnalytics: analyticsController.getFacultyAnalytics,
});

const PORT = process.env.PORT || 50056;
server.bindAsync(
  `0.0.0.0:${PORT}`,
  grpc.ServerCredentials.createInsecure(),
  (err, boundPort) => {
    if (err) {
      console.error("[analytics-service] Failed to bind:", err);
      process.exit(1);
    }
    console.log(`[analytics-service] gRPC server listening on port ${boundPort}`);
  }
);
