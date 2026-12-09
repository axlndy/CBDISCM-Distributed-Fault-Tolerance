// Starts the Schedule node as a gRPC server (its own node, port 50055).
require("dotenv").config(); // reads .env when running without Docker
const { loadProto, grpc } = require("./loadProto");
const scheduleController = require("./controllers/scheduleController");

// Read schedule.proto and get the "schedule" package from it
const schedulePackage = loadProto("schedule.proto", "schedule");
const PORT = process.env.PORT || 50055;

// Create the gRPC server and connect the proto's functions to the controller.
// The names must match the proto exactly (GetMySchedule).
const server = new grpc.Server();
server.addService(schedulePackage.ScheduleService.service, scheduleController);

// Listen on every network address (0.0.0.0) so other containers and laptops can reach it.
// createInsecure = no TLS encryption (fine inside our own network).
server.bindAsync(`0.0.0.0:${PORT}`, grpc.ServerCredentials.createInsecure(), (err) => {
  if (err) {
    console.error("[schedule-service] Failed to start:", err.message);
    process.exit(1);
  }
  console.log(`[schedule-service] gRPC server running on port ${PORT}`);
});