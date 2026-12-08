// GRADES API (handled by the Grades node)
//
// Student:
// GET  /api/grades/me
//   -> [{ code, title, units, term, grade }]
//
// Faculty:
// GET  /api/grades/courses                -> courses this faculty teaches (same shape as /api/courses)
// GET  /api/grades/roster/:courseId       -> [{ student_id, id_number, name, grade | null }]
// POST /api/grades  body { course_id, term, grades: [{ student_id, grade }] }
//   -> { saved: <number> }
import { api, MOCK } from "./client";
import { mock } from "./mock";

export const myGrades = () => (MOCK ? mock.myGrades() : api("GET", "/grades/me"));

export const facultyCourses = () => (MOCK ? mock.facultyCourses() : api("GET", "/grades/courses"));

export const roster = (courseId) => (MOCK ? mock.roster(courseId) : api("GET", `/grades/roster/${courseId}`));

export const uploadGrades = (course_id, term, grades) =>
  MOCK ? mock.uploadGrades(course_id, term, grades) : api("POST", "/grades", { course_id, term, grades });
