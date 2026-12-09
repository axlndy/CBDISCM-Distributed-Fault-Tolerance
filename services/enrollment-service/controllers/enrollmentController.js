
 // CONTROLLER: Handles gRPC requests for the Enrollment Service.
// Calls the Model and returns the results to the View node.

const { grpc } = require("../loadProto");
const Enrollment = require("../models/enrollmentModel");

// Converts database errors into appropriate gRPC errors.
function mapError(err) {
  switch (err.code) {
    case "INVALID_STUDENT":
    case "COURSE_NOT_FOUND":
    case "NOT_ENROLLED":
      return {
        code: grpc.status.NOT_FOUND,
        message: err.message,
      };
    
    case "COURSE_CLOSED":
    case "COURSE_FULL":
    case "SCHEDULE_CONFLICT":
    case "ALREADY_GRADED":
      return {
        code: grpc.status.FAILED_PRECONDITION,
        message: err.message,
      };

    case "ALREADY_ENROLLED":
      return {
        code: grpc.status.ALREADY_EXISTS,
        message: err.message,
      };

    case "25006":
      return {
        code: grpc.status.UNAVAILABLE,
        message: "Primary database is offline (read-only failover active). Enrolling is temporarily unavailable.",
      };

    default: {
      // Detect common PostgreSQL connection failures.
      const code = String(err.code || "");

      const connectionError =
        code.startsWith("08") ||
        [
          "ECONNREFUSED",
          "ECONNRESET",
          "ETIMEDOUT",
          "57P01",
          "57P02",
          "57P03",
        ].includes(code);

      if (connectionError) {
        return {
          code: grpc.status.UNAVAILABLE,
          message: "Enrollment database is unavailable.",
        };
      }

      return {
        code: grpc.status.INTERNAL,
        message: "An internal enrollment service error occurred.",
      };
    }
  }
}

// Converts database enrollment records into protobuf-compatible messages.
function formatEnrollment(enrollment) {
  const enrolledAt = enrollment.enrolled_at;

  return {
    student_id: enrollment.student_id.trim(),
    course_id: enrollment.course_id,
    enrolled_at:
      enrolledAt instanceof Date
        ? enrolledAt.toISOString()
        : String(enrolledAt || ""),
  };
}

// ENROLL
// Receives student_id and course_id.
// Returns the newly created enrollment.
async function Enroll(call, callback) {
  try {
    const { student_id, course_id } = call.request;

    // Validate request parameters.
    if (!/^\d{8}$/.test(student_id || "")) {
      return callback({
        code: grpc.status.INVALID_ARGUMENT,
        message: "A valid 8-digit student ID is required.",
      });
    }

    if (!Number.isInteger(course_id) || course_id <= 0) {
      return callback({
        code: grpc.status.INVALID_ARGUMENT,
        message: "A valid course ID is required.",
      });
    }

    // Call the Model to process enrollment.
    const enrollment = await Enrollment.enrollStudent(
      student_id,
      course_id
    );

    // Return successful enrollment.
    return callback(null, formatEnrollment(enrollment));

  } catch (err) {
    console.error(
      "[enrollment-service] Enroll failed:",
      err.message
    );

    return callback(mapError(err));
  }
}

// LIST MY ENROLLMENTS
// Retrieves all current-term enrollments for a student.
async function ListMyEnrollments(call, callback) {
  try {
    const { student_id } = call.request;

    // Validate student ID.
    if (!/^\d{8}$/.test(student_id || "")) {
      return callback({
        code: grpc.status.INVALID_ARGUMENT,
        message: "A valid 8-digit student ID is required.",
      });
    }

    // Call the Model to retrieve the student's enrollments.
    const enrollments = await Enrollment.findMyEnrollments(
      student_id
    );

    // Return the list of enrollments.
    return callback(null, {
      enrollments: enrollments.map(formatEnrollment),
    });

  } catch (err) {
    console.error(
      "[enrollment-service] ListMyEnrollments failed:",
      err.message
    );

    return callback(mapError(err));
  }
}

async function Drop(call, callback) {
  try {
    const { student_id, course_id } = call.request;

    if (!/^\d{8}$/.test(student_id || "")) {
      return callback({
        code: grpc.status.INVALID_ARGUMENT,
        message: "A valid 8-digit student ID is required.",
      });
    }

    if (!Number.isInteger(course_id) || course_id <= 0) {
      return callback({
        code: grpc.status.INVALID_ARGUMENT,
        message: "A valid course ID is required.",
      });
    }

    const result = await Enrollment.dropStudent(student_id, course_id);
    return callback(null, result);
  } catch (err) {
    console.error("[enrollment-service] Drop failed:", err.message);
    return callback(mapError(err));
  }
}

module.exports = {
  Enroll,
  Drop,
  ListMyEnrollments,
};
