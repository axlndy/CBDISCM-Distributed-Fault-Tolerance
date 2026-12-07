// CONTROLLER: receives the browser's request, asks the Course node over gRPC,
// and sends the answer back as JSON.
const courseClient = require("../grpc-clients/courseClient");
const { callService, toHttpError } = require("../grpc-clients/callService");

async function listCourses(req, res) {
  try {
    const openOnly = req.query.open === "true";
    const response = await callService(courseClient, "ListCourses", { open_only: openOnly });
    res.json(response.courses);
  } catch (err) {
    console.error("[gateway] ListCourses failed:", err.code, err.details);
    const { status, body } = toHttpError(err, "Course service");
    res.status(status).json(body);
  }
}

async function getCourse(req, res) {
  try {
    const course = await callService(courseClient, "GetCourse", { id: Number(req.params.id) });
    res.json(course);
  } catch (err) {
    const { status, body } = toHttpError(err, "Course service");
    res.status(status).json(body);
  }
}

module.exports = { listCourses, getCourse };
