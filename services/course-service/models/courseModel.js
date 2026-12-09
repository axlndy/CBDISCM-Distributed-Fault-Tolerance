// MODEL: the only file that talks to the database for courses.
const pool = require("../db");

// Builds the schedule text from course_schedules, e.g. "MW 09:15-10:45".
// Days with the same time are grouped; day letters: M T W H(Thu) F S.
const SCHEDULE_TEXT = `
  SELECT string_agg(t.days || ' ' || t.times, ', ' ORDER BY t.first_day, t.times)
  FROM (
    SELECT
      string_agg(
        CASE s.day WHEN 'Mon' THEN 'M' WHEN 'Tue' THEN 'T' WHEN 'Wed' THEN 'W'
                   WHEN 'Thu' THEN 'H' WHEN 'Fri' THEN 'F' WHEN 'Sat' THEN 'S' END,
        '' ORDER BY s.day
      ) AS days,
      to_char(s.start_time, 'HH24:MI') || '-' || to_char(s.end_time, 'HH24:MI') AS times,
      min(s.day) AS first_day
    FROM course_schedules s
    WHERE s.course_id = c.id
    GROUP BY s.start_time, s.end_time
  ) t
`;

// Faculty name for display, e.g. "Maria Santos" or "Carlos Mendoza Jr."
const FACULTY_NAME = `concat_ws(' ', u.first_name, u.last_name, u.suffix)`;

// Term label, e.g. "AY 2026-2027, Term 1"
const TERM_LABEL = `'AY ' || t.start_year || '-' || (t.start_year + 1) || ', Term ' || t.term_number`;

// Each meeting of the course as a list, sorted Mon -> Sat:
//   [{ day: "Mon", start_time: "09:15", end_time: "10:45", room: "GK 304" }, ...]
// json_agg builds the list in SQL; pg turns it into a JavaScript array.
const MEETINGS = `
  SELECT COALESCE(json_agg(json_build_object(
           'day', s.day::text,
           'start_time', to_char(s.start_time, 'HH24:MI'),
           'end_time', to_char(s.end_time, 'HH24:MI'),
           'room', COALESCE(s.room, '')
         ) ORDER BY s.day, s.start_time), '[]'::json)
  FROM course_schedules s
  WHERE s.course_id = c.id
`;

const BASE_QUERY = `
  SELECT c.id, c.code, c.title, c.section, c.units, c.capacity,
         c.enrolled_count, c.is_open, c.modality::text AS modality,
         COALESCE((${SCHEDULE_TEXT}), 'TBA') AS schedule,
         (${MEETINGS}) AS meetings,
         COALESCE(${FACULTY_NAME}, 'TBA') AS faculty_name,
         ${TERM_LABEL} AS term
  FROM courses c
  JOIN terms t ON t.id = c.term_id
  LEFT JOIN users u ON u.id_number = c.faculty_id
`;

// Only sections offered in the current term.
// Sorted by time first (the section's earliest class start, e.g. 07:30 before 09:15),
// then by course code, then section.
const ORDER = `
  ORDER BY (SELECT min(s.start_time) FROM course_schedules s WHERE s.course_id = c.id) NULLS LAST,
           c.code, c.section
`;

// facultyId: when set, only that faculty's own sections (used for the faculty view)
async function findAll({ openOnly, facultyId = null }) {
  const open = openOnly ? "AND c.is_open = TRUE AND c.enrolled_count < c.capacity" : "";
  const params = [];
  let mine = "";
  if (facultyId) {
    params.push(facultyId);
    mine = "AND c.faculty_id = $1";
  }
  const { rows } = await pool.query(`${BASE_QUERY} WHERE t.is_current ${open} ${mine} ${ORDER}`, params);
  return rows;
}

async function findById(id) {
  const { rows } = await pool.query(`${BASE_QUERY} WHERE c.id = $1`, [id]);
  return rows[0] || null;
}

module.exports = { findAll, findById };
