const express = require("express");
const gradesClient = require("../grpc-clients/gradesClient");
const { callService, toHttpError } = require("../grpc-clients/callService");
const { requireAuth, requireRole } = require("../middleware/requireAuth");

const router = express.Router();
const VALID_GRADES = new Set([0.0, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0]);

// GET /api/grades/my or /api/grades/me - student's grades
async function getMyGrades(req, res) {
  try {
    const response = await callService(gradesClient, "GetMyGrades", {
      student_id: req.user.id_number,
    });
    const grades = (response.grades || []).map((g) => ({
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
    console.error("[view-node] GetMyGrades failed:", err.code, err.details);
    const { status, body } = toHttpError(err, "Grades service");
    return res.status(status).json(body);
  }
}

router.get("/my", requireAuth, requireRole("student"), getMyGrades);
router.get("/me", requireAuth, requireRole("student"), getMyGrades);

// GET /api/grades/courses (and /api/grades/faculty/courses alias)
async function getFacultyCourses(req, res) {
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
}

router.get("/courses", requireAuth, requireRole("faculty"), getFacultyCourses);
router.get("/faculty/courses", requireAuth, requireRole("faculty"), getFacultyCourses);

// GET /api/grades/roster/:courseId (and /api/grades/faculty/courses/:courseId/roster alias)
async function getCourseRoster(req, res) {
  const courseId = Number(req.params.courseId);
  if (!Number.isInteger(courseId) || courseId <= 0) {
    return res.status(400).json({ error: "Invalid course ID." });
  }

  try {
    const response = await callService(gradesClient, "GetRoster", {
      course_id: courseId,
      faculty_id: req.user.id_number,
    });
    const students = (response.students || []).map((s) => ({
      student_id: s.student_id,
      first_name: s.first_name,
      middle_name: s.middle_name || null,
      last_name: s.last_name,
      suffix: s.suffix || null,
      grade: s.has_grade ? Number(s.grade) : null,
    }));
    return res.json(students);
  } catch (err) {
    console.error("[view-node] GetRoster failed:", err.code, err.details);
    const { status, body } = toHttpError(err, "Grades service");
    return res.status(status).json(body);
  }
}

router.get("/roster/:courseId", requireAuth, requireRole("faculty"), getCourseRoster);
router.get("/faculty/courses/:courseId/roster", requireAuth, requireRole("faculty"), getCourseRoster);

// POST /api/grades (body: { course_id, grades }) and /api/grades/faculty/courses/:courseId/grades
async function handleUploadGrades(req, res) {
  const courseId = Number(req.params.courseId ?? req.body?.course_id);
  const rawGrades = req.body?.grades;

  if (!Number.isInteger(courseId) || courseId <= 0) {
    return res.status(400).json({ error: "Invalid course ID." });
  }
  if (!Array.isArray(rawGrades) || rawGrades.length === 0) {
    return res.status(400).json({ error: "grades must be a non-empty array." });
  }

  const normalized = [];
  for (const item of rawGrades) {
    const val = Number(item?.grade);
    if (!item || typeof item.student_id !== "string" || !item.student_id.trim() || !VALID_GRADES.has(val)) {
      return res.status(400).json({
        error: "Each grade needs a student_id and a valid DLSU grade (0.0, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0).",
      });
    }
    normalized.push({ student_id: item.student_id.trim(), grade: val });
  }

  try {
    const response = await callService(gradesClient, "UploadGrades", {
      faculty_id: req.user.id_number,
      course_id: courseId,
      grades: normalized,
    });
    const saved = Number(response.updated_count || 0);
    return res.json({ saved, ok: Boolean(response.ok), updated_count: saved });
  } catch (err) {
    console.error("[view-node] UploadGrades failed:", err.code, err.details);
    const { status, body } = toHttpError(err, "Grades service");
    return res.status(status).json(body);
  }
}

router.post("/", requireAuth, requireRole("faculty"), handleUploadGrades);
router.post("/faculty/courses/:courseId/grades", requireAuth, requireRole("faculty"), handleUploadGrades);

module.exports = router;
