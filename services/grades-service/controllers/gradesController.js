const grpc = require("@grpc/grpc-js");
const gradesModel = require("../models/gradesModel");

function mapErrorToGrpc(err) {
  if (err.domainCode && grpc.status[err.domainCode] !== undefined) {
    return { code: grpc.status[err.domainCode], message: err.message };
  }
  if (err.code === "25006") {
    return {
      code: grpc.status.UNAVAILABLE,
      message: "Primary database is offline (read-only failover active). Uploading grades is temporarily unavailable.",
    };
  }
  return { code: grpc.status.INTERNAL, message: "Grades operation failed." };
}

async function getMyGrades(call, callback) {
  try {
    const studentId = String(call.request.student_id || "").trim();
    if (!studentId) {
      return callback({
        code: grpc.status.INVALID_ARGUMENT,
        message: "student_id is required.",
      });
    }

    const rows = await gradesModel.getStudentGrades(studentId);
    const grades = rows.map((r) => ({
      id: r.id,
      course_id: r.course_id,
      code: r.code,
      title: r.title,
      section: r.section,
      units: r.units,
      term: r.term,
      start_year: r.start_year,
      term_number: r.term_number,
      grade: Number(r.grade),
      uploaded_at: r.uploaded_at ? new Date(r.uploaded_at).toISOString() : "",
    }));

    return callback(null, { grades });
  } catch (err) {
    console.error("[grades-service] GetMyGrades error:", err);
    return callback(mapErrorToGrpc(err));
  }
}

async function getFacultyCourses(call, callback) {
  try {
    const facultyId = String(call.request.faculty_id || "").trim();
    if (!facultyId) {
      return callback({
        code: grpc.status.INVALID_ARGUMENT,
        message: "faculty_id is required.",
      });
    }

    const courses = await gradesModel.getFacultyCourses(facultyId);
    return callback(null, { courses });
  } catch (err) {
    console.error("[grades-service] GetFacultyCourses error:", err);
    return callback(mapErrorToGrpc(err));
  }
}

async function getRoster(call, callback) {
  try {
    const courseId = Number(call.request.course_id);
    const facultyId = String(call.request.faculty_id || "").trim();

    if (!Number.isInteger(courseId) || courseId <= 0) {
      return callback({
        code: grpc.status.INVALID_ARGUMENT,
        message: "Valid course_id is required.",
      });
    }

    const rows = await gradesModel.getCourseRoster(courseId, facultyId);
    const students = rows.map((r) => ({
      student_id: r.student_id,
      first_name: r.first_name,
      middle_name: r.middle_name || "",
      last_name: r.last_name,
      suffix: r.suffix || "",
      email: r.email || "",
      has_grade: r.grade !== null && r.grade !== undefined,
      grade: r.grade !== null && r.grade !== undefined ? Number(r.grade) : 0,
      uploaded_at: r.uploaded_at ? new Date(r.uploaded_at).toISOString() : "",
    }));

    return callback(null, { students });
  } catch (err) {
    console.error("[grades-service] GetRoster error:", err);
    return callback(mapErrorToGrpc(err));
  }
}

async function uploadGrades(call, callback) {
  try {
    const facultyId = String(call.request.faculty_id || "").trim();
    const courseId = Number(call.request.course_id);
    const grades = call.request.grades || [];

    if (!facultyId || !Number.isInteger(courseId) || courseId <= 0) {
      return callback({
        code: grpc.status.INVALID_ARGUMENT,
        message: "Valid faculty_id and course_id are required.",
      });
    }

    const result = await gradesModel.uploadGrades(facultyId, courseId, grades);
    return callback(null, result);
  } catch (err) {
    console.error("[grades-service] UploadGrades error:", err);
    return callback(mapErrorToGrpc(err));
  }
}

module.exports = {
  getMyGrades,
  getFacultyCourses,
  getRoster,
  uploadGrades,
};
