const express = require("express");
const analyticsClient = require("../grpc-clients/analyticsClient");
const { callService, toHttpError } = require("../grpc-clients/callService");
const { requireAuth, requireRole } = require("../middleware/requireAuth");

const router = express.Router();

// GET /api/analytics/me (Student only)
router.get("/me", requireAuth, requireRole("student"), async (req, res) => {
  try {
    const response = await callService(analyticsClient, "GetStudentAnalytics", {
      student_id: req.user.id_number,
    });
    return res.json(response);
  } catch (err) {
    console.error("[view-node] GetStudentAnalytics failed:", err.code, err.details);
    const { status, body } = toHttpError(err, "Analytics service");
    return res.status(status).json(body);
  }
});

// GET /api/analytics/faculty (Faculty only)
router.get("/faculty", requireAuth, requireRole("faculty"), async (req, res) => {
  try {
    const response = await callService(analyticsClient, "GetFacultyAnalytics", {
      faculty_id: req.user.id_number,
    });
    return res.json(response);
  } catch (err) {
    console.error("[view-node] GetFacultyAnalytics failed:", err.code, err.details);
    const { status, body } = toHttpError(err, "Analytics service");
    return res.status(status).json(body);
  }
});

module.exports = router;
