const pool = require("../db");

const GRADE_BUCKETS = ["4.0", "3.5", "3.0", "2.5", "2.0", "1.5", "1.0", "0.0"];

function buildDistribution(gradeNumbers) {
  const counts = Object.fromEntries(GRADE_BUCKETS.map((g) => [g, 0]));
  for (const val of gradeNumbers) {
    const key = Number(val).toFixed(1);
    if (counts[key] !== undefined) counts[key] += 1;
  }
  return GRADE_BUCKETS.map((grade) => ({ grade, count: counts[grade] }));
}

function classifyStanding(termGpa, lowestGrade, units) {
  if (units < 12 || lowestGrade < 2.0) return "Not eligible";
  if (termGpa >= 3.4) return "First DL";
  if (termGpa >= 3.0) return "Second DL";
  return "Not eligible";
}


async function getStudentAnalytics(studentId) {
  const [gradesRes, currentLoadRes] = await Promise.all([
    pool.query(
      `SELECT g.grade::float8 AS grade,
              c.units,
              t.start_year,
              t.term_number,
              ('AY ' || t.start_year || '-' || (t.start_year + 1) || ', Term ' || t.term_number) AS term
       FROM grades g
       JOIN courses c ON c.id = g.course_id
       JOIN terms t   ON t.id = c.term_id
       WHERE g.student_id = $1
       ORDER BY t.start_year DESC, t.term_number DESC, c.code ASC`,
      [studentId]
    ),
    pool.query(
      `SELECT COUNT(*)::int AS course_count,
              COALESCE(SUM(c.units), 0)::int AS total_units
       FROM enrollments e
       JOIN courses c ON c.id = e.course_id
       JOIN terms t   ON t.id = c.term_id AND t.is_current = TRUE
       WHERE e.student_id = $1`,
      [studentId]
    ),
  ]);

  const rows = gradesRes.rows;
  const termMap = new Map();
  let totalWeighted = 0;
  let totalUnits = 0;

  for (const row of rows) {
    const grade = Number(row.grade);
    const units = Number(row.units);
    totalWeighted += grade * units;
    totalUnits += units;

    if (!termMap.has(row.term)) {
      termMap.set(row.term, {
        term: row.term,
        start_year: Number(row.start_year),
        term_number: Number(row.term_number),
        units: 0,
        weighted: 0,
        course_count: 0,
        lowest_grade: grade,
      });
    }
    const bucket = termMap.get(row.term);
    bucket.units += units;
    bucket.weighted += grade * units;
    bucket.course_count += 1;
    bucket.lowest_grade = Math.min(bucket.lowest_grade, grade);
  }

  let firstHonors = 0;
  let secondHonors = 0;

  const terms = [...termMap.values()].map((t) => {
    const termGpa = t.units > 0 ? t.weighted / t.units : 0;
    const standing = classifyStanding(termGpa, t.lowest_grade, t.units);
    if (standing === "First DL") firstHonors += 1;
    if (standing === "Second DL") secondHonors += 1;

    return {
      term: t.term,
      start_year: t.start_year,
      term_number: t.term_number,
      units: t.units,
      course_count: t.course_count,
      term_gpa: Number(termGpa.toFixed(4)),
      lowest_grade: t.lowest_grade,
      standing,
    };
  });

  const currentLoad = currentLoadRes.rows[0] || { course_count: 0, total_units: 0 };

  return {
    has_gpa: totalUnits > 0,
    cumulative_gpa: totalUnits > 0 ? Number((totalWeighted / totalUnits).toFixed(4)) : 0,
    total_units_completed: totalUnits,
    total_courses_graded: rows.length,
    current_term_units: Number(currentLoad.total_units || 0),
    current_term_courses: Number(currentLoad.course_count || 0),
    first_honors_terms: firstHonors,
    second_honors_terms: secondHonors,
    terms,
    grade_distribution: buildDistribution(rows.map((r) => r.grade)),
  };
}

async function getFacultyAnalytics(facultyId) {
  const [sectionsRes, gradesRes] = await Promise.all([
    pool.query(
      `SELECT c.id AS course_id,
              c.code,
              c.title,
              c.section,
              c.enrolled_count,
              c.capacity,
              ('AY ' || t.start_year || '-' || (t.start_year + 1) || ', Term ' || t.term_number) AS term
       FROM courses c
       JOIN terms t ON t.id = c.term_id AND t.is_current = TRUE
       WHERE c.faculty_id = $1
       ORDER BY c.code ASC, c.section ASC`,
      [facultyId]
    ),
    pool.query(
      `SELECT g.course_id, g.grade::float8 AS grade
       FROM grades g
       JOIN courses c ON c.id = g.course_id
       JOIN terms t   ON t.id = c.term_id AND t.is_current = TRUE
       WHERE c.faculty_id = $1`,
      [facultyId]
    ),
  ]);

  const gradesByCourse = new Map();
  const allGrades = [];
  for (const row of gradesRes.rows) {
    const val = Number(row.grade);
    allGrades.push(val);
    if (!gradesByCourse.has(row.course_id)) gradesByCourse.set(row.course_id, []);
    gradesByCourse.get(row.course_id).push(val);
  }

  let totalEnrolled = 0;
  let totalCapacity = 0;

  const sections = sectionsRes.rows.map((sec) => {
    const enrolled = Number(sec.enrolled_count || 0);
    const capacity = Number(sec.capacity || 0);
    totalEnrolled += enrolled;
    totalCapacity += capacity;

    const list = gradesByCourse.get(sec.course_id) || [];
    const gradedCount = list.length;
    const avg = gradedCount > 0 ? list.reduce((s, g) => s + g, 0) / gradedCount : 0;
    const passed = list.filter((g) => g >= 1.0).length;
    const passRate = gradedCount > 0 ? (passed / gradedCount) * 100 : 0;

    return {
      course_id: sec.course_id,
      code: sec.code,
      title: sec.title,
      section: sec.section,
      enrolled_count: enrolled,
      capacity,
      graded_count: gradedCount,
      has_average: gradedCount > 0,
      average_grade: Number(avg.toFixed(4)),
      pass_rate: Number(passRate.toFixed(1)),
      distribution: buildDistribution(list),
    };
  });

  const totalGraded = allGrades.length;
  const overallAvg = totalGraded > 0 ? allGrades.reduce((s, g) => s + g, 0) / totalGraded : 0;

  return {
    current_term: sectionsRes.rows[0]?.term || "",
    total_sections: sections.length,
    total_enrolled: totalEnrolled,
    total_capacity: totalCapacity,
    total_graded: totalGraded,
    has_overall_average: totalGraded > 0,
    overall_average: Number(overallAvg.toFixed(4)),
    sections,
    overall_distribution: buildDistribution(allGrades),
  };
}

module.exports = {
  getStudentAnalytics,
  getFacultyAnalytics,
};
