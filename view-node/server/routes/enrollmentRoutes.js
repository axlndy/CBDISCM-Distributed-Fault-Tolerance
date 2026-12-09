const express = require("express");
const enrollmentClient = require("../grpc-clients/enrollmentClient");
const { callService, toHttpError } = require("../grpc-clients/callService");
const { requireAuth, requireRole } = require("../middleware/requireAuth");

const router = express.Router();

router.use(requireAuth, requireRole("student"));

// POST /api/enrollments
// Enroll the currently logged-in student.
router.post("/", async (req, res) => {
  const courseId = Number(req.body && req.body.course_id);

  if (!Number.isInteger(courseId) || courseId <= 0) {
    return res.status(400).json({
      error: "A valid course_id is required.",
    });
  }

  try {
    const response = await callService(enrollmentClient, "Enroll", {
      student_id: req.user.id_number,
      course_id: courseId,
    });

    return res.status(201).json(response);
  } catch (err) {
    console.error("[view-node] Enroll failed:", err.code, err.details);

    const { status, body } = toHttpError(err, "Enrollment service");
    return res.status(status).json(body);
  }
});

// DELETE /api/enrollments/:courseId
// Drop an enrolled current-term course for the logged-in student.
router.delete("/:courseId", async (req, res) => {
  const courseId = Number(req.params.courseId);

  if (!Number.isInteger(courseId) || courseId <= 0) {
    return res.status(400).json({
      error: "A valid courseId is required.",
    });
  }

  try {
    const response = await callService(enrollmentClient, "Drop", {
      student_id: req.user.id_number,
      course_id: courseId,
    });

    return res.json(response);
  } catch (err) {
    console.error("[view-node] Drop failed:", err.code, err.details);

    const { status, body } = toHttpError(err, "Enrollment service");
    return res.status(status).json(body);
  }
});

// Shared handler for retrieving the student's enrollments.
async function getMyEnrollments(req, res) {
  try {
    const response = await callService(
      enrollmentClient,
      "ListMyEnrollments",
      {
        student_id: req.user.id_number,
      }
    );

    return res.json(response.enrollments || []);
  } catch (err) {
    console.error(
      "[view-node] ListMyEnrollments failed:",
      err.code,
      err.details
    );

    const { status, body } = toHttpError(err, "Enrollment service");
    return res.status(status).json(body);
  }
}

// Support both frontend URL formats.
router.get("/", getMyEnrollments);
router.get("/me", getMyEnrollments);

module.exports = router;
