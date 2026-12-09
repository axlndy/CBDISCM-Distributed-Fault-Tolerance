// COURSES API (handled by the Course node). Current term only.
//
// GET /api/courses?open=true
//   -> [{ id, code, title, section, units, modality, capacity, enrolled_count, is_open,
//         faculty_name, schedule, term, meetings }]
//   modality: "Full Online" | "Full F2F" | "Hybrid"
//   schedule: "MW 09:15-10:45"      term: "AY 2026-2027, Term 1"
//   meetings: [{ day: "Mon", start_time: "09:15", end_time: "10:45", room: "GK 304" or "" }]
import { api, MOCK } from "./client";
import { mock } from "./mock";

export const listCourses = ({ openOnly = false } = {}) =>
  MOCK ? mock.listCourses({ openOnly }) : api("GET", `/courses?open=${openOnly}`);
