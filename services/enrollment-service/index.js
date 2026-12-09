require("dotenv").config();
const grpc = require("@grpc/grpc-js");
const { loadEnrollmentProto } = require("./loadProto");
const enrollmentController = require("./controllers/enrollmentController");

const enrollmentProto = loadEnrollmentProto();
const server = new grpc.Server();

server.addService(enrollmentProto.EnrollmentService.service, {
  Enroll: enrollmentController.enroll,
  ListMyEnrollments: enrollmentController.listMyEnrollments,
});

const PORT = process.env.PORT || 50053;
server.bindAsync(
  `0.0.0.0:${PORT}`,
  grpc.ServerCredentials.createInsecure(),
  (err, boundPort) => {
    if (err) {
      console.error("[enrollment-service] Failed to bind:", err);
      process.exit(1);
    }
    console.log(`[enrollment-service] gRPC server listening on port ${boundPort}`);
  }
);
