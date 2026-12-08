
 // ENROLLMENT NODE: Starts the Enrollment Service as a gRPC server.

require("dotenv").config();

const { loadProto, grpc } = require("./loadProto");
const enrollmentController = require("./controllers/enrollmentController");

// Load the Enrollment Service definition from enrollment.proto.
const enrollmentPackage = loadProto(
  "enrollment.proto",
  "enrollment"
);

// Port assigned to the Enrollment Service.
const PORT = process.env.PORT || 50053;

// Create the gRPC server.
const server = new grpc.Server();

// Register the Enrollment Controller.
server.addService(
  enrollmentPackage.EnrollmentService.service,
  enrollmentController
);

// Start listening for gRPC requests.
server.bindAsync(
  `0.0.0.0:${PORT}`,
  grpc.ServerCredentials.createInsecure(),
  (err, port) => {
    if (err) {
      console.error(
        "[enrollment-service] Failed to start:",
        err.message
      );
      process.exit(1);
    }

    console.log(
      `[enrollment-service] gRPC server running on port ${port}`
    );
  }
);
