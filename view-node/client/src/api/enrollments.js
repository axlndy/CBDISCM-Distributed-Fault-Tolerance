// ENROLLMENT API (handled by the Enrollment node). Students only, current term only.
// The student is taken from the login token, never from the request body.
//
// GET  /api/enrollments/me             -> [{ student_id: "12412345", course_id }]
// POST /api/enrollments  body { course_id }
//   -> { student_id, course_id }
//   errors (400) with a message, e.g. "CSOPESY S11 is already full."
import { api, MOCK } from "./client";
import { mock } from "./mock";

export const myEnrollments = () => (MOCK ? mock.myEnrollments() : api("GET", "/enrollments/me"));

export const enroll = (course_id) =>
  MOCK ? mock.enroll(course_id) : api("POST", "/enrollments", { course_id });

export const dropCourse = (courseId) =>
  MOCK ? Promise.resolve({ ok: true, course_id: courseId }) : api("DELETE", `/enrollments/${courseId}`);
