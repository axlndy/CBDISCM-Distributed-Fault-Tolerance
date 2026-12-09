const pool = require("../db");

const VALID_GRADES = new Set([0.0, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0]);

class DomainError extends Error {
  constructor(code, message) {
    super(message);
    this.domainCode = code;
  }
}

async function getStudentGrades(studentId) {
  const { rows } = await pool.query(
    `SELECT g.id,
            g.course_id,
            c.code,
            c.title,
            c.section,
            c.units,
            ('AY ' || t.start_year || '-' || (t.start_year + 1) || ', Term ' || t.term_number) AS term,
            t.start_year,
            t.term_number,
            g.grade::float8 AS grade,
            g.uploaded_at
     FROM grades g
     JOIN courses c ON c.id = g.course_id
     JOIN terms t   ON t.id = c.term_id
     WHERE g.student_id = $1
     ORDER BY t.start_year DESC, t.term_number DESC, c.code ASC`,
    [studentId]
  );
  return rows;
}

async function getFacultyCourses(facultyId) {
  const { rows } = await pool.query(
    `SELECT c.id,
            c.code,
            c.title,
            c.section,
            c.units,
            c.modality::text AS modality,
            c.capacity,
            c.enrolled_count,
            c.is_open,
            ('AY ' || t.start_year || '-' || (t.start_year + 1) || ', Term ' || t.term_number) AS term,
            COALESCE(
              (SELECT STRING_AGG(
                 s.day::text || ' ' || TO_CHAR(s.start_time, 'HH24:MI') || '-' || TO_CHAR(s.end_time, 'HH24:MI'),
                 ', ' ORDER BY s.day, s.start_time
               )
               FROM course_schedules s
               WHERE s.course_id = c.id),
              ''
            ) AS schedule
     FROM courses c
     JOIN terms t ON t.id = c.term_id AND t.is_current = TRUE
     WHERE c.faculty_id = $1
     ORDER BY c.code ASC, c.section ASC`,
    [facultyId]
  );
  return rows;
}

async function getCourseRoster(courseId, facultyId) {
  const courseRes = await pool.query(
    "SELECT id, faculty_id FROM courses WHERE id = $1",
    [courseId]
  );
  const course = courseRes.rows[0];
  if (!course) {
    throw new DomainError("NOT_FOUND", "Course section not found.");
  }
  if (facultyId && course.faculty_id !== facultyId) {
    throw new DomainError("PERMISSION_DENIED", "You do not teach this section.");
  }

  const { rows } = await pool.query(
    `SELECT u.id_number AS student_id,
            u.first_name,
            u.middle_name,
            u.last_name,
            u.suffix,
            u.email,
            g.grade::float8 AS grade,
            g.uploaded_at
     FROM enrollments e
     JOIN users u ON u.id_number = e.student_id
     LEFT JOIN grades g ON g.student_id = e.student_id AND g.course_id = e.course_id
     WHERE e.course_id = $1
     ORDER BY u.last_name ASC, u.first_name ASC`,
    [courseId]
  );
  return rows;
}

async function uploadGrades(facultyId, courseId, gradeEntries) {
  if (!Array.isArray(gradeEntries) || gradeEntries.length === 0) {
    throw new DomainError("INVALID_ARGUMENT", "At least one grade entry is required.");
  }

  for (const entry of gradeEntries) {
    const val = Number(entry.grade);
    if (!entry.student_id || Number.isNaN(val) || !VALID_GRADES.has(val)) {
      throw new DomainError(
        "INVALID_ARGUMENT",
        `Invalid grade (${entry.grade}) for student ${entry.student_id}. Allowed values: 0.0, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0.`
      );
    }
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const courseRes = await client.query(
      "SELECT id, faculty_id FROM courses WHERE id = $1",
      [courseId]
    );
    const course = courseRes.rows[0];
    if (!course) {
      throw new DomainError("NOT_FOUND", "Course section not found.");
    }
    if (course.faculty_id !== facultyId) {
      throw new DomainError("PERMISSION_DENIED", "You can only upload grades for sections you teach.");
    }

    const rosterRes = await client.query(
      "SELECT student_id FROM enrollments WHERE course_id = $1",
      [courseId]
    );
    const enrolledSet = new Set(rosterRes.rows.map((r) => r.student_id));

    for (const entry of gradeEntries) {
      const studentId = String(entry.student_id).trim();
      if (!enrolledSet.has(studentId)) {
        throw new DomainError(
          "FAILED_PRECONDITION",
          `Student ${studentId} is not enrolled in this section.`
        );
      }

      await client.query(
        `INSERT INTO grades (student_id, course_id, grade, uploaded_by, uploaded_at)
         VALUES ($1, $2, $3, $4, NOW())
         ON CONFLICT (student_id, course_id)
         DO UPDATE SET grade = EXCLUDED.grade,
                       uploaded_by = EXCLUDED.uploaded_by,
                       uploaded_at = NOW()`,
        [studentId, courseId, Number(entry.grade), facultyId]
      );
    }

    await client.query("COMMIT");
    return { ok: true, updated_count: gradeEntries.length };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  DomainError,
  getStudentGrades,
  getFacultyCourses,
  getCourseRoster,
  uploadGrades,
};
