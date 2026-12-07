// Starts the Course service as a gRPC server (its own node).
require("dotenv").config();
const { loadProto, grpc } = require("./loadProto");
const handlers = require("./handlers/courseHandlers");

const coursePackage = loadProto("course.proto", "course");
const PORT = process.env.PORT || 50052;

const server = new grpc.Server();
server.addService(coursePackage.CourseService.service, handlers);

server.bindAsync(`0.0.0.0:${PORT}`, grpc.ServerCredentials.createInsecure(), (err) => {
  if (err) {
    console.error("[course-service] Failed to start:", err.message);
    process.exit(1);
  }
  console.log(`[course-service] gRPC server running on port ${PORT}`);
});
