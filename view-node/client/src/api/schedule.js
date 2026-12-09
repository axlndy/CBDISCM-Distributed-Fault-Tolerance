// SCHEDULE API (handled by the Schedule node). Current term only.
// The user is taken from the login token, so it works for both students and faculty.
//
// GET /api/schedule/me
//   -> { term: "AY 2026-2027, Term 1",
//        meetings: [{ course_id, code, title, section, modality, day: "Mon",
//                     start_time: "09:15", end_time: "10:45", room: "GK 304" or "",
//                     faculty_name }] }
import { api, MOCK } from "./client";
import { mock } from "./mock";

export const mySchedule = () => (MOCK ? mock.mySchedule() : api("GET", "/schedule/me"));
