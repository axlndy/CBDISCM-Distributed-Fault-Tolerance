const pool = require("../db");

class DomainError extends Error {
  constructor(code, message) {
    super(message);
    this.domainCode = code;
  }
}

async function listMyEnrollments(studentId) {
  const { rows } = await pool.query(
    `SELECT e.id, e.student_id, e.course_id, c.code, c.title, c.section, c.units, e.enrolled_at
     FROM enrollments e
     JOIN courses c ON c.id = e.course_id
     JOIN terms t   ON t.id = c.term_id AND t.is_current = TRUE
     WHERE e.student_id = $1
     ORDER BY c.code, c.section`,
    [studentId]
  );
  return rows;
}

async function enrollStudent(studentId, courseId) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // Lock the course row so two students cannot claim the last seat simultaneously
    const courseRes = await client.query(
      `SELECT c.id, c.code, c.title, c.section, c.units, c.capacity, c.enrolled_count, c.is_open, t.is_current
       FROM courses c
       JOIN terms t ON t.id = c.term_id
       WHERE c.id = $1
       FOR UPDATE`,
      [courseId]
    );

    const course = courseRes.rows[0];
    if (!course) {
      throw new DomainError("NOT_FOUND", "Course section not found.");
    }
    if (!course.is_current) {
      throw new DomainError("FAILED_PRECONDITION", "You can only enroll in current-term sections.");
    }
    if (!course.is_open) {
      throw new DomainError("FAILED_PRECONDITION", "This section is closed.");
    }
    if (course.enrolled_count >= course.capacity) {
      throw new DomainError("FAILED_PRECONDITION", "This section is already full.");
    }

    const existing = await client.query(
      "SELECT id FROM enrollments WHERE student_id = $1 AND course_id = $2",
      [studentId, courseId]
    );
    if (existing.rows.length > 0) {
      throw new DomainError("ALREADY_EXISTS", "You are already enrolled in this section.");
    }

    const insertRes = await client.query(
      `INSERT INTO enrollments (student_id, course_id)
       VALUES ($1, $2)
       RETURNING id, student_id, course_id, enrolled_at`,
      [studentId, courseId]
    );

    await client.query(
      "UPDATE courses SET enrolled_count = enrolled_count + 1 WHERE id = $1",
      [courseId]
    );

    await client.query("COMMIT");

    const row = insertRes.rows[0];
    return {
      id: row.id,
      student_id: row.student_id,
      course_id: row.course_id,
      code: course.code,
      title: course.title,
      section: course.section,
      units: course.units,
      enrolled_at: row.enrolled_at,
    };
  } catch (err) {
    await client.query("ROLLBACK");
    if (err.code === "23505") {
      throw new DomainError("ALREADY_EXISTS", "You are already enrolled in this section.");
    }
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  DomainError,
  listMyEnrollments,
  enrollStudent,
};
