
 // MODEL: handles all database operations for enrollment.
const pool = require("../db");

// Custom error helper for enrollment validation.
function enrollmentError(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

// Enroll a student in a course.
// The course row is locked during the transaction to prevent overbooking.
async function enrollStudent(studentId, courseId) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // 1. Verify that the student exists and has the student role.
    const studentResult = await client.query(
      `SELECT id_number
       FROM users
       WHERE id_number = $1 AND role = 'student'`,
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

    // 6. Insert the enrollment record.
    const enrollmentResult = await client.query(
      `INSERT INTO enrollments (student_id, course_id)
       VALUES ($1, $2)
       RETURNING student_id, course_id, enrolled_at`,
      [studentId, courseId]
    );

    // 7. Update the course seat count.
    await client.query(
      `UPDATE courses
       SET enrolled_count = enrolled_count + 1
       WHERE id = $1`,
      [courseId]
    );

    // 8. Save both operations together.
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

module.exports = {
  enrollStudent,
  findMyEnrollments,
};
