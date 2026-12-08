// COURSES API (handled by the Course node)
//
// GET /api/courses?open=true
//   -> [{ id, code, title, section, units, capacity, enrolled_count, is_open, faculty_name, schedule }]
import { api, MOCK } from "./client";
import { mock } from "./mock";

export const listCourses = ({ openOnly = false } = {}) =>
  MOCK ? mock.listCourses({ openOnly }) : api("GET", `/courses?open=${openOnly}`);
