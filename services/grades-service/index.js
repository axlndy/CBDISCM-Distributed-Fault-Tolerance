require("dotenv").config();
const grpc = require("@grpc/grpc-js");
const { loadGradesProto } = require("./loadProto");
const gradesController = require("./controllers/gradesController");

const gradesProto = loadGradesProto();
const server = new grpc.Server();

server.addService(gradesProto.GradesService.service, {
  GetMyGrades: gradesController.getMyGrades,
  GetFacultyCourses: gradesController.getFacultyCourses,
  GetRoster: gradesController.getRoster,
  UploadGrades: gradesController.uploadGrades,
});

const PORT = process.env.PORT || 50054;
server.bindAsync(
  `0.0.0.0:${PORT}`,
  grpc.ServerCredentials.createInsecure(),
  (err, boundPort) => {
    if (err) {
      console.error("[grades-service] Failed to bind:", err);
      process.exit(1);
    }
    console.log(`[grades-service] gRPC server listening on port ${boundPort}`);
  }
);
