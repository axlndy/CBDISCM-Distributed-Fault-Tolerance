// ENROLLMENT API (handled by the Enrollment node) - students only
//
// GET  /api/enrollments/me             -> [{ course_id, term }]
// POST /api/enrollments  body { course_id }
//   -> { student_id, course_id, term }
//   errors (400) with a message, e.g. "CSOPESY S11 is already full."
import { api, MOCK } from "./client";
import { mock } from "./mock";

export const myEnrollments = () => (MOCK ? mock.myEnrollments() : api("GET", "/enrollments/me"));

export const enroll = (course_id) =>
  MOCK ? mock.enroll(course_id) : api("POST", "/enrollments", { course_id });
