const express = require("express");
const courseController = require("../controllers/courseController");

const router = express.Router();

router.get("/", courseController.listCourses); // GET /api/courses?open=true
router.get("/:id", courseController.getCourse); // GET /api/courses/3

module.exports = router;
