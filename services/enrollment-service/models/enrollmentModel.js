// MODEL: handles all database operations for enrollment.
const pool = require("../db");

// Custom error helper for enrollment validation.
function enrollmentError(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

// Enroll a student in a course.
// Locks both the student row and the course row to prevent schedule races and overbooking.
async function enrollStudent(studentId, courseId) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // 1. Verify that the student exists, has the student role, and lock their row
    //    so concurrent enrollments by the same student cannot bypass schedule checks.
    const studentResult = await client.query(
      `SELECT id_number
       FROM users
       WHERE id_number = $1 AND role = 'student'
       FOR UPDATE`,
      [studentId]
    );

    if (studentResult.rowCount === 0) {
      throw enrollmentError(
        "INVALID_STUDENT",
        "Student account not found."
      );
    }

    // 2. Find the course in the current term and lock its row.
    const courseResult = await client.query(
      `SELECT c.id, c.code, c.section, c.capacity,
              c.enrolled_count, c.is_open
       FROM courses c
       JOIN terms t ON t.id = c.term_id
       WHERE c.id = $1 AND t.is_current = TRUE
       FOR UPDATE OF c`,
      [courseId]
    );

    if (courseResult.rowCount === 0) {
      throw enrollmentError(
        "COURSE_NOT_FOUND",
        "Course not found in the current term."
      );
    }

    const course = courseResult.rows[0];

    // 3. Check if enrollment is open.
    if (!course.is_open) {
      throw enrollmentError(
        "COURSE_CLOSED",
        `${course.code} ${course.section} is closed for enrollment.`
      );
    }

    // 4. Check available seats.
    if (course.enrolled_count >= course.capacity) {
      throw enrollmentError(
        "COURSE_FULL",
        `${course.code} ${course.section} is already full.`
      );
    }

    // 5. Prevent duplicate enrollment.
    const existingEnrollment = await client.query(
      `SELECT id
       FROM enrollments
       WHERE student_id = $1 AND course_id = $2`,
      [studentId, courseId]
    );

    if (existingEnrollment.rowCount > 0) {
      throw enrollmentError(
        "ALREADY_ENROLLED",
        `You are already enrolled in ${course.code} ${course.section}.`
      );
    }

    // 6. Prevent overlapping schedules with the student's current-term enrollments.
    const scheduleConflict = await client.query(
      `SELECT
         ec.code AS conflict_code,
         ec.section AS conflict_section,
         ns.day::text AS day,
         TO_CHAR(ns.start_time, 'HH24:MI') AS new_start,
         TO_CHAR(ns.end_time, 'HH24:MI') AS new_end,
         TO_CHAR(es.start_time, 'HH24:MI') AS existing_start,
         TO_CHAR(es.end_time, 'HH24:MI') AS existing_end
       FROM enrollments e
       JOIN courses ec ON ec.id = e.course_id
       JOIN terms et ON et.id = ec.term_id AND et.is_current = TRUE
       JOIN course_schedules es ON es.course_id = ec.id
       JOIN course_schedules ns ON ns.course_id = $2
       WHERE e.student_id = $1
         AND ec.id <> $2
         AND es.day = ns.day
         AND ns.start_time < es.end_time
         AND ns.end_time > es.start_time
       ORDER BY ns.day, ns.start_time
       LIMIT 1`,
      [studentId, courseId]
    );

    if (scheduleConflict.rowCount > 0) {
      const conflict = scheduleConflict.rows[0];
      throw enrollmentError(
        "SCHEDULE_CONFLICT",
        `Schedule conflict: ${course.code} ${course.section} (${conflict.day} ${conflict.new_start}-${conflict.new_end}) overlaps with ${conflict.conflict_code} ${conflict.conflict_section} (${conflict.day} ${conflict.existing_start}-${conflict.existing_end}).`
      );
    }

    // 7. Insert the enrollment record.
    const enrollmentResult = await client.query(
      `INSERT INTO enrollments (student_id, course_id)
       VALUES ($1, $2)
       RETURNING student_id, course_id, enrolled_at`,
      [studentId, courseId]
    );

    // 8. Update the course seat count.
    await client.query(
      `UPDATE courses
       SET enrolled_count = enrolled_count + 1
       WHERE id = $1`,
      [courseId]
    );

    // 9. Save both operations together.
    await client.query("COMMIT");

    return enrollmentResult.rows[0];

  } catch (err) {
    await client.query("ROLLBACK");

    // Handle unexpected duplicate enrollment conflicts.
    if (err.code === "23505") {
      throw enrollmentError(
        "ALREADY_ENROLLED",
        "You are already enrolled in this course."
      );
    }

    throw err;

  } finally {
    client.release();
  }
}

// Retrieve a student's enrollments for the current term.
async function findMyEnrollments(studentId) {
  const { rows } = await pool.query(
    `SELECT e.student_id, e.course_id, e.enrolled_at
     FROM enrollments e
     JOIN courses c ON c.id = e.course_id
     JOIN terms t ON t.id = c.term_id
     WHERE e.student_id = $1
       AND t.is_current = TRUE
     ORDER BY e.enrolled_at DESC`,
    [studentId]
  );

  return rows;
}

// Drop a student from a current-term course.
// Locks both student and course rows and decrements enrolled_count atomically.
async function dropStudent(studentId, courseId) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // 1. Lock the student row.
    const studentResult = await client.query(
      `SELECT id_number
       FROM users
       WHERE id_number = $1 AND role = 'student'
       FOR UPDATE`,
      [studentId]
    );

    if (studentResult.rowCount === 0) {
      throw enrollmentError("INVALID_STUDENT", "Student account not found.");
    }

    // 2. Lock the current-term course row.
    const courseResult = await client.query(
      `SELECT c.id, c.code, c.section, c.enrolled_count
       FROM courses c
       JOIN terms t ON t.id = c.term_id
       WHERE c.id = $1 AND t.is_current = TRUE
       FOR UPDATE OF c`,
      [courseId]
    );

    if (courseResult.rowCount === 0) {
      throw enrollmentError(
        "COURSE_NOT_FOUND",
        "Course not found in the current term."
      );
    }

    const course = courseResult.rows[0];

    // 3. Block dropping if a final grade has already been posted.
    const gradeCheck = await client.query(
      `SELECT id
       FROM grades
       WHERE student_id = $1 AND course_id = $2`,
      [studentId, courseId]
    );

    if (gradeCheck.rowCount > 0) {
      throw enrollmentError(
        "ALREADY_GRADED",
        `Cannot drop ${course.code} ${course.section} because a grade has already been posted.`
      );
    }

    // 4. Delete the enrollment record.
    const deleted = await client.query(
      `DELETE FROM enrollments
       WHERE student_id = $1 AND course_id = $2
       RETURNING student_id, course_id`,
      [studentId, courseId]
    );

    if (deleted.rowCount === 0) {
      throw enrollmentError(
        "NOT_ENROLLED",
        `You are not enrolled in ${course.code} ${course.section}.`
      );
    }

    // 5. Free up the seat safely.
    await client.query(
      `UPDATE courses
       SET enrolled_count = GREATEST(enrolled_count - 1, 0)
       WHERE id = $1`,
      [courseId]
    );

    await client.query("COMMIT");

    return {
      ok: true,
      student_id: deleted.rows[0].student_id.trim(),
      course_id: deleted.rows[0].course_id,
    };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  enrollStudent,
  dropStudent,
  findMyEnrollments,
};
