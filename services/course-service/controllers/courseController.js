// CONTROLLER: the logic for each function in course.proto.
// The View node calls these over gRPC. Each gets (call, callback): call.request = input, callback(err, output).
const { grpc } = require("../loadProto");
const Course = require("../models/courseModel");

async function ListCourses(call, callback) {
  try {
    const courses = await Course.findAll({
      openOnly: call.request.open_only,
      facultyId: call.request.faculty_id || null, // faculty only see their own sections
    });
    callback(null, { courses });
  } catch (err) {
    console.error("[course-service] ListCourses failed:", err.message);
    // Tell the gateway "I'm up, but my database isn't" with a proper gRPC error code
    callback({ code: grpc.status.UNAVAILABLE, message: "Course database is unavailable" });
  }
}

async function GetCourse(call, callback) {
  try {
    const course = await Course.findById(call.request.id);
    if (!course) {
      return callback({ code: grpc.status.NOT_FOUND, message: `Course ${call.request.id} not found` });
    }
    callback(null, course);
  } catch (err) {
    console.error("[course-service] GetCourse failed:", err.message);
    callback({ code: grpc.status.UNAVAILABLE, message: "Course database is unavailable" });
  }
}

module.exports = { ListCourses, GetCourse };
