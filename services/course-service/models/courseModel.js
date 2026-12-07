// MODEL: the only file that talks to the database for courses.
const pool = require("../db");

const BASE_QUERY = `
  SELECT c.id, c.code, c.title, c.section, c.units, c.capacity,
         c.enrolled_count, c.is_open, c.schedule,
         COALESCE(u.name, 'TBA') AS faculty_name
  FROM courses c
  LEFT JOIN users u ON u.id = c.faculty_id
`;

async function findAll({ openOnly }) {
  const where = openOnly ? "WHERE c.is_open = TRUE AND c.enrolled_count < c.capacity" : "";
  const { rows } = await pool.query(`${BASE_QUERY} ${where} ORDER BY c.code, c.section`);
  return rows;
}

async function findById(id) {
  const { rows } = await pool.query(`${BASE_QUERY} WHERE c.id = $1`, [id]);
  return rows[0] || null;
}

module.exports = { findAll, findById };
