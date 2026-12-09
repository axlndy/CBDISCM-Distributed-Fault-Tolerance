const express = require("express");
const gradesClient = require("../grpc-clients/gradesClient");
const { callService, toHttpError } = require("../grpc-clients/callService");
const { requireAuth, requireRole } = require("../middleware/requireAuth");

const router = express.Router();

// GET /api/grades/my or /api/grades/me - student's grades
async function getMyGrades(req, res) {
  try {
    const response = await callService(gradesClient, "GetMyGrades", {
      student_id: req.user.id_number,
    });

    return res.json(response.grades || []);
  } catch (err) {
    console.error(
      "[view-node] GetMyGrades failed:",
      err.code,
      err.details
    );

    const { status, body } = toHttpError(err, "Grades service");
    return res.status(status).json(body);
  }
}

router.get("/my", requireAuth, requireRole("student"), getMyGrades);
router.get("/me", requireAuth, requireRole("student"), getMyGrades);

// GET /api/grades/faculty/courses
router.get("/faculty/courses", requireAuth, requireRole("faculty"), async (req, res) => {
  try {
    const response = await callService(gradesClient, "GetFacultyCourses", {
      faculty_id: req.user.id_number,
    });
    return res.json(response.courses || []);
  } catch (err) {
    console.error("[view-node] GetFacultyCourses failed:", err.code, err.details);
    const { status, body } = toHttpError(err, "Grades service");
    return res.status(status).json(body);
  }
});

// GET /api/grades/faculty/courses/:courseId/roster
router.get("/faculty/courses/:courseId/roster", requireAuth, requireRole("faculty"), async (req, res) => {
  const courseId = Number(req.params.courseId);
  if (!Number.isInteger(courseId) || courseId <= 0) {
    return res.status(400).json({ error: "Invalid course ID." });
  }

  try {
    const response = await callService(gradesClient, "GetRoster", {
      course_id: courseId,
      faculty_id: req.user.id_number,
    });
    return res.json(response.students || []);
  } catch (err) {
    console.error("[view-node] GetRoster failed:", err.code, err.details);
    const { status, body } = toHttpError(err, "Grades service");
    return res.status(status).json(body);
  }
});

// POST /api/grades/faculty/courses/:courseId/grades
// Body: { "grades": [{ "student_id": "2024-001", "grade": 1.5 }] }
router.post("/faculty/courses/:courseId/grades", requireAuth, requireRole("faculty"), async (req, res) => {
  const courseId = Number(req.params.courseId);
  const grades = req.body && req.body.grades;

  if (!Number.isInteger(courseId) || courseId <= 0) {
    return res.status(400).json({ error: "Invalid course ID." });
  }
  if (!Array.isArray(grades) || grades.length === 0) {
    return res.status(400).json({ error: "grades must be a non-empty array." });
  }

  const validGrades = grades.every((item) =>
    item &&
    typeof item.student_id === "string" &&
    item.student_id.trim() &&
    typeof item.grade === "number" &&
    Number.isFinite(item.grade) &&
    item.grade >= 0 &&
    item.grade <= 4 &&
    Number.isInteger(item.grade * 2)
  );
  if (!validGrades) {
    return res.status(400).json({ error: "Each grade needs a student_id and a number from 0.0 to 4.0 in 0.5 steps." });
  }

  try {
    const response = await callService(gradesClient, "UploadGrades", {
      faculty_id: req.user.id_number,
      course_id: courseId,
      grades: grades.map((item) => ({
        student_id: item.student_id.trim(),
        grade: item.grade,
      })),
    });
    return res.json(response);
  } catch (err) {
    console.error("[view-node] UploadGrades failed:", err.code, err.details);
    const { status, body } = toHttpError(err, "Grades service");
    return res.status(status).json(body);
  }
});

module.exports = router;