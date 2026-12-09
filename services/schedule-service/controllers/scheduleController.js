// CONTROLLER: the logic of the Schedule node.
// Runs when the gateway calls GetMySchedule (defined in proto/schedule.proto).
// Each gRPC function gets (call, callback):
//   call.request          -> the input  { id_number, role }
//   callback(err, output) -> send back an error, or the answer { term, meetings }
const { grpc } = require("../loadProto");
const Schedule = require("../models/scheduleModel");

async function GetMySchedule(call, callback) {
  const { id_number, role } = call.request;

  // 1) Check the input. The gateway should always send valid values,
  //    but a node shouldn't trust its input blindly.
  if (!/^[0-9]{8}$/.test(id_number)) {
    return callback({ code: grpc.status.INVALID_ARGUMENT, message: "ID number must be 8 digits." });
  }
  if (role !== "student" && role !== "faculty") {
    return callback({ code: grpc.status.INVALID_ARGUMENT, message: "Role must be student or faculty." });
  }

  try {
    // 2) Pick the right query based on the role, and get the term label.
    //    Promise.all runs both queries at the same time instead of one after the other.
    const [term, meetings] = await Promise.all([
      Schedule.currentTermLabel(),
      role === "student" ? Schedule.forStudent(id_number) : Schedule.forFaculty(id_number),
    ]);

    // 3) Send the answer back, in the shape of ScheduleResponse.
    callback(null, { term, meetings });
  } catch (err) {
    // Both databases unreachable (or another DB error): tell the gateway
    // "I'm up, but I can't get the data" with a standard gRPC error code.
    console.error("[schedule-service] GetMySchedule failed:", err.message);
    callback({ code: grpc.status.UNAVAILABLE, message: "Schedule database is unavailable" });
  }
}

module.exports = { GetMySchedule };