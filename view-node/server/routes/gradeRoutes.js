const express = require("express");
const grpc = require("@grpc/grpc-js");
const gradesClient = require("../grpc-clients/gradesClient");
const { requireAuth, requireRole } = require("../middleware/requireAuth");

const router = express.Router();
const GRPC_DEADLINE_MS = Number(process.env.GRPC_DEADLINE_MS) || 2000;

function callGrades(method, request) {
  return new Promise((resolve, reject) => {
    const deadline = new Date(Date.now() + GRPC_DEADLINE_MS);
    gradesClient[method](request, { deadline }, (err, response) => {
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
    return res.status(503).json({ error: "Grades service is currently unavailable" });
  }
  if (err.code === grpc.status.PERMISSION_DENIED) {
    return res.status(403).json({ error: err.details || "Forbidden" });
  }
  if (
    err.code === grpc.status.INVALID_ARGUMENT ||
    err.code === grpc.status.FAILED_PRECONDITION
  ) {
    return res.status(400).json({ error: err.details || "Invalid grade request" });
  }
  if (err.code === grpc.status.NOT_FOUND) {
    return res.status(404).json({ error: err.details || "Course section not found" });
  }
  console.error("[view-node] Grades error:", err);
  return res.status(500).json({ error: "Internal server error" });
}

router.use(requireAuth);

// GET /api/grades/me (Student only)
// -> [{ code, title, units, term, grade }]
router.get("/me", requireRole("student"), async (req, res) => {
  try {
    const result = await callGrades("GetMyGrades", {
      student_id: req.user.id_number,
    });
    const grades = (result.grades || []).map((g) => ({
      id: g.id,
      course_id: g.course_id,
      code: g.code,
      title: g.title,
      section: g.section,
      units: g.units,
      term: g.term,
      grade: Number(g.grade),
    }));
    return res.json(grades);
  } catch (err) {
    return handleGrpcError(err, res);
  }
});

// GET /api/grades/courses (Faculty only, current term)
router.get("/courses", requireRole("faculty"), async (req, res) => {
  try {
    const result = await callGrades("GetFacultyCourses", {
      faculty_id: req.user.id_number,
    });
    return res.json(result.courses || []);
  } catch (err) {
    return handleGrpcError(err, res);
  }
});

// GET /api/grades/roster/:courseId (Faculty only)
// -> [{ student_id, first_name, middle_name, last_name, suffix, grade | null }]
router.get("/roster/:courseId", requireRole("faculty"), async (req, res) => {
  try {
    const courseId = Number(req.params.courseId);
    if (!Number.isInteger(courseId) || courseId <= 0) {
      return res.status(400).json({ error: "Valid courseId is required" });
    }

    const result = await callGrades("GetRoster", {
      course_id: courseId,
      faculty_id: req.user.id_number,
    });
    const students = (result.students || []).map((s) => ({
      student_id: s.student_id,
      first_name: s.first_name,
      middle_name: s.middle_name || null,
      last_name: s.last_name,
      suffix: s.suffix || null,
      grade: s.has_grade ? Number(s.grade) : null,
    }));
    return res.json(students);
  } catch (err) {
    return handleGrpcError(err, res);
  }
});

// POST /api/grades (Faculty only)
// body: { course_id, grades: [{ student_id, grade }] } -> { saved: <number> }
router.post("/", requireRole("faculty"), async (req, res) => {
  try {
    const courseId = Number(req.body?.course_id);
    const rawGrades = Array.isArray(req.body?.grades) ? req.body.grades : [];

    if (!Number.isInteger(courseId) || courseId <= 0) {
      return res.status(400).json({ error: "Valid course_id is required" });
    }

    const grades = rawGrades
      .filter((g) => g && g.student_id && g.grade !== null && g.grade !== "" && g.grade !== undefined)
      .map((g) => ({
        student_id: String(g.student_id).trim(),
        grade: Number(g.grade),
      }));

    if (grades.length === 0) {
      return res.status(400).json({ error: "Enter at least one grade to save." });
    }

    const result = await callGrades("UploadGrades", {
      faculty_id: req.user.id_number,
      course_id: courseId,
      grades,
    });
    return res.json({ saved: Number(result.updated_count || 0) });
  } catch (err) {
    return handleGrpcError(err, res);
  }
});

module.exports = router;
