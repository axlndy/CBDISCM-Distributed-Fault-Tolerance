// VIEW NODE ROUTES: no business logic here.
// Each route only forwards the browser's request to the Course node over gRPC
// and sends the answer back as JSON. The real logic (controller) lives on the
// Course node: services/course-service/controllers/courseController.js
const express = require("express");
const courseClient = require("../grpc-clients/courseClient");
const { callService, toHttpError } = require("../grpc-clients/callService");
const { requireAuth } = require("../middleware/requireAuth");

const router = express.Router();
router.use(requireAuth);

// GET /api/courses?open=true
// Students see every section. Faculty only see their own (taken from the login token).
router.get("/", async (req, res) => {
  try {
    const response = await callService(courseClient, "ListCourses", {
      open_only: req.query.open === "true",
      faculty_id: req.user.role === "faculty" ? req.user.id_number : "",
    });
    res.json(response.courses);
  } catch (err) {
    console.error("[view-node] ListCourses failed:", err.code, err.details);
    const { status, body } = toHttpError(err, "Course service");
    res.status(status).json(body);
  }
});

// GET /api/courses/3
router.get("/:id", async (req, res) => {
  try {
    res.json(await callService(courseClient, "GetCourse", { id: Number(req.params.id) }));
  } catch (err) {
    const { status, body } = toHttpError(err, "Course service");
    res.status(status).json(body);
  }
});

module.exports = router;
