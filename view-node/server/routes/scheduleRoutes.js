// VIEW NODE ROUTES for the schedule: no business logic here.
// Forwards the request to the Schedule node over gRPC and returns the answer as JSON.
// The real logic lives on the Schedule node: services/schedule-service/controllers/scheduleController.js
const express = require("express");
const scheduleClient = require("../grpc-clients/scheduleClient");
const { callService, toHttpError } = require("../grpc-clients/callService");
const { requireAuth } = require("../middleware/requireAuth");

const router = express.Router();

// GET /api/schedule/me -> { term, meetings: [...] }
// Who's asking comes from the login token (req.user), never from the browser,
// so nobody can look at someone else's schedule.
router.get("/me", requireAuth, async (req, res) => {
  try {
    const response = await callService(scheduleClient, "GetMySchedule", {
      id_number: req.user.id_number,
      role: req.user.role,
    });
    res.json({ term: response.term, meetings: response.meetings });
  } catch (err) {
    console.error("[view-node] GetMySchedule failed:", err.code, err.details);
    const { status, body } = toHttpError(err, "Schedule service");
    res.status(status).json(body);
  }
});

module.exports = router;
