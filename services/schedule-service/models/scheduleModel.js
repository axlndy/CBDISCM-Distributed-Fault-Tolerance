// MODEL: the only file in the Schedule node that talks to the database.
// Gets the class meetings for the CURRENT term, for a student or a faculty member.
const db = require("../db");

// Columns returned for every meeting (same for students and faculty).
// ::text turns enum values (modality, day) into plain text for gRPC.
// to_char(..., 'HH24:MI') turns a TIME like 09:15:00 into "09:15".
const MEETING_COLUMNS = `
  c.id AS course_id, c.code, c.title, c.section,
  c.modality::text AS modality,
  s.day::text AS day,
  to_char(s.start_time, 'HH24:MI') AS start_time,
  to_char(s.end_time, 'HH24:MI') AS end_time,
  COALESCE(s.room, '') AS room,
  COALESCE(concat_ws(' ', f.first_name, f.last_name, f.suffix), 'TBA') AS faculty_name
`;

// Joins shared by both queries:
//   course_schedules -> the meeting days and times
//   terms            -> keep only the current term
//   users (f)        -> the faculty's name
const MEETING_JOINS = `
  JOIN course_schedules s ON s.course_id = c.id
  JOIN terms t            ON t.id = c.term_id AND t.is_current
  LEFT JOIN users f       ON f.id_number = c.faculty_id
`;

// Sorted Mon -> Sat (weekday is an enum, so it sorts in that order), then by time
const ORDER = `ORDER BY s.day, s.start_time`;

// Student: every class they're enrolled in this term
async function forStudent(idNumber) {
  const { rows } = await db.query(
    `SELECT ${MEETING_COLUMNS}
     FROM enrollments e
     JOIN courses c ON c.id = e.course_id
     ${MEETING_JOINS}
     WHERE e.student_id = $1
     ${ORDER}`,
    [idNumber]
  );
  return rows;
}

// Faculty: every class they teach this term
async function forFaculty(idNumber) {
  const { rows } = await db.query(
    `SELECT ${MEETING_COLUMNS}
     FROM courses c
     ${MEETING_JOINS}
     WHERE c.faculty_id = $1
     ${ORDER}`,
    [idNumber]
  );
  return rows;
}

// Label of the current term, e.g. "AY 2026-2027, Term 1"
async function currentTermLabel() {
  const { rows } = await db.query(
    `SELECT 'AY ' || start_year || '-' || (start_year + 1) || ', Term ' || term_number AS label
     FROM terms WHERE is_current`
  );
  return rows[0] ? rows[0].label : "";
}

module.exports = { forStudent, forFaculty, currentTermLabel };