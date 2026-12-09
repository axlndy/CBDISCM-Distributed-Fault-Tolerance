const grpc = require("@grpc/grpc-js");
const analyticsModel = require("../models/analyticsModel");

function mapError(err) {
  const code = String(err.code || "");
  if (code.startsWith("08") || ["ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "57P01", "57P03"].includes(code)) {
    return { code: grpc.status.UNAVAILABLE, message: "Analytics database is unavailable." };
  }
  return { code: grpc.status.INTERNAL, message: "Analytics operation failed." };
}

async function getStudentAnalytics(call, callback) {
  try {
    const studentId = String(call.request.student_id || "").trim();
    if (!studentId) {
      return callback({ code: grpc.status.INVALID_ARGUMENT, message: "student_id is required." });
    }
    const result = await analyticsModel.getStudentAnalytics(studentId);
    return callback(null, result);
  } catch (err) {
    console.error("[analytics-service] GetStudentAnalytics error:", err);
    return callback(mapError(err));
  }
}

async function getFacultyAnalytics(call, callback) {
  try {
    const facultyId = String(call.request.faculty_id || "").trim();
    if (!facultyId) {
      return callback({ code: grpc.status.INVALID_ARGUMENT, message: "faculty_id is required." });
    }
    const result = await analyticsModel.getFacultyAnalytics(facultyId);
    return callback(null, result);
  } catch (err) {
    console.error("[analytics-service] GetFacultyAnalytics error:", err);
    return callback(mapError(err));
  }
}

module.exports = {
  getStudentAnalytics,
  getFacultyAnalytics,
};
