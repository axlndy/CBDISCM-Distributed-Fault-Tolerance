const express = require("express");
const grpc = require("@grpc/grpc-js");
const enrollmentClient = require("../grpc-clients/enrollmentClient");
const { requireAuth, requireRole } = require("../middleware/requireAuth");

const router = express.Router();
const GRPC_DEADLINE_MS = Number(process.env.GRPC_DEADLINE_MS) || 2000;

function callEnrollment(method, request) {
  return new Promise((resolve, reject) => {
    const deadline = new Date(Date.now() + GRPC_DEADLINE_MS);
    enrollmentClient[method](request, { deadline }, (err, response) => {
      if (err) return reject(err);
      resolve(response);
    });
  });
}

function handleGrpcError(err, res) {
  if (
    err.code === grpc.status.UNAVAILABLE ||
    err.code === grpc.status.DEADLINE_EXCEEDED
  ) {
    return res.status(503).json({ error: "Enrollment service is currently unavailable" });
  }
  if (err.code === grpc.status.ALREADY_EXISTS) {
    return res.status(409).json({ error: err.details || "Already enrolled in this section" });
  }
  if (
    err.code === grpc.status.FAILED_PRECONDITION ||
    err.code === grpc.status.INVALID_ARGUMENT
  ) {
    return res.status(400).json({ error: err.details || "Cannot enroll in this section" });
  }
  if (err.code === grpc.status.NOT_FOUND) {
    return res.status(404).json({ error: err.details || "Course section not found" });
  }
  console.error("[view-node] Enrollment error:", err);
  return res.status(500).json({ error: "Internal server error" });
}

// Students only for all enrollment endpoints
router.use(requireAuth, requireRole("student"));

async function handleList(req, res) {
  try {
    const result = await callEnrollment("ListMyEnrollments", {
      student_id: req.user.id_number,
    });
    return res.json(result.enrollments || []);
  } catch (err) {
    return handleGrpcError(err, res);
  }
}

router.get("/", handleList);
router.get("/me", handleList);

router.post("/", async (req, res) => {
  try {
    const courseId = Number(req.body?.course_id);
    if (!Number.isInteger(courseId) || courseId <= 0) {
      return res.status(400).json({ error: "Valid course_id is required" });
    }

    const created = await callEnrollment("Enroll", {
      student_id: req.user.id_number,
      course_id: courseId,
    });
    return res.status(201).json(created);
  } catch (err) {
    return handleGrpcError(err, res);
  }
});

module.exports = router;
