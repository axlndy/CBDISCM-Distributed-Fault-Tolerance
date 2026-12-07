import { useCallback, useEffect, useState } from "react";
import { apiGet } from "../api/client";
import ServiceDown from "../components/ServiceDown";

export default function CoursesPage() {
  const [courses, setCourses] = useState([]);
  const [openOnly, setOpenOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setCourses(await apiGet(`/courses?open=${openOnly}`));
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [openOnly]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <section>
      <div className="page-header">
        <h1>Available Courses</h1>
        <label>
          <input type="checkbox" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} />
          Show open courses only
        </label>
      </div>

      {loading && <p>Loading courses…</p>}
      {!loading && error && <ServiceDown message={error.message} onRetry={load} />}

      {!loading && !error && (
        <table>
          <thead>
            <tr>
              <th>Code</th>
              <th>Title</th>
              <th>Section</th>
              <th>Units</th>
              <th>Schedule</th>
              <th>Faculty</th>
              <th>Slots</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {courses.map((c) => {
              const full = c.enrolled_count >= c.capacity;
              const status = !c.is_open ? "Closed" : full ? "Full" : "Open";
              return (
                <tr key={c.id}>
                  <td>{c.code}</td>
                  <td>{c.title}</td>
                  <td>{c.section}</td>
                  <td>{c.units}</td>
                  <td>{c.schedule}</td>
                  <td>{c.faculty_name}</td>
                  <td>
                    {c.enrolled_count}/{c.capacity}
                  </td>
                  <td>
                    <span className={`badge badge-${status.toLowerCase()}`}>{status}</span>
                  </td>
                </tr>
              );
            })}
            {courses.length === 0 && (
              <tr>
                <td colSpan="8">No courses found.</td>
              </tr>
            )}
          </tbody>
        </table>
      )}
    </section>
  );
}
