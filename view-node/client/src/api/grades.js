// GRADES API (handled by the Grades node)
// The student/faculty is taken from the login token, never from the request body.
//
// Student:
// GET  /api/grades/me
//   -> [{ code, title, units, term: "AY 2025-2026, Term 3", grade }]   (all past terms)
//
// Faculty (current term only):
// GET  /api/grades/courses                -> sections this faculty teaches (same shape as /api/courses)
// GET  /api/grades/roster/:courseId
//   -> [{ student_id: "12012345", first_name, middle_name, last_name, suffix, grade | null }]
// POST /api/grades  body { course_id, grades: [{ student_id: "12012345", grade: 3.5 }] }
//   -> { saved: <number> }
import { api, MOCK } from "./client";
import { mock } from "./mock";

export const myGrades = () => (MOCK ? mock.myGrades() : api("GET", "/grades/me"));

export const facultyCourses = () => (MOCK ? mock.facultyCourses() : api("GET", "/grades/courses"));

export const roster = (courseId) => (MOCK ? mock.roster(courseId) : api("GET", `/grades/roster/${courseId}`));

export const uploadGrades = (course_id, grades) =>
  MOCK ? mock.uploadGrades(course_id, grades) : api("POST", "/grades", { course_id, grades });
