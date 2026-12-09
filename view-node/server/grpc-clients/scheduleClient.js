// gRPC CLIENT: lets the gateway call functions on the Schedule node.
const { loadProto, grpc } = require("./loadProto");

const schedulePackage = loadProto("schedule.proto", "schedule");
const SCHEDULE_SERVICE_URL = process.env.SCHEDULE_SERVICE_URL || "localhost:50055";

const client = new schedulePackage.ScheduleService(SCHEDULE_SERVICE_URL, grpc.credentials.createInsecure());

module.exports = client;
