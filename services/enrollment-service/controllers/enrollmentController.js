const grpc = require("@grpc/grpc-js");
const enrollmentModel = require("../models/enrollmentModel");

function toProtoEnrollment(row) {
  return {
    id: row.id,
    student_id: row.student_id,
    course_id: row.course_id,
    code: row.code,
    title: row.title,
    section: row.section,
    units: row.units,
    enrolled_at: row.enrolled_at ? new Date(row.enrolled_at).toISOString() : "",
  };
}

function mapErrorToGrpc(err) {
  if (err.domainCode && grpc.status[err.domainCode] !== undefined) {
    return { code: grpc.status[err.domainCode], message: err.message };
  }
  return { code: grpc.status.INTERNAL, message: "Enrollment operation failed." };
}

async function enroll(call, callback) {
  try {
    const studentId = String(call.request.student_id || "").trim();
    const courseId = Number(call.request.course_id);

    if (!studentId || !Number.isInteger(courseId) || courseId <= 0) {
      return callback({
        code: grpc.status.INVALID_ARGUMENT,
        message: "Valid student_id and course_id are required.",
      });
    }

    const created = await enrollmentModel.enrollStudent(studentId, courseId);
    return callback(null, toProtoEnrollment(created));
  } catch (err) {
    console.error("[enrollment-service] Enroll error:", err);
    return callback(mapErrorToGrpc(err));
  }
}

async function listMyEnrollments(call, callback) {
  try {
    const studentId = String(call.request.student_id || "").trim();
    if (!studentId) {
      return callback({
        code: grpc.status.INVALID_ARGUMENT,
        message: "student_id is required.",
      });
    }

    const rows = await enrollmentModel.listMyEnrollments(studentId);
    return callback(null, { enrollments: rows.map(toProtoEnrollment) });
  } catch (err) {
    console.error("[enrollment-service] ListMyEnrollments error:", err);
    return callback(mapErrorToGrpc(err));
  }
}

module.exports = { enroll, listMyEnrollments };
