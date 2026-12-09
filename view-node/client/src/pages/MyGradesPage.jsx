import { useCallback, useEffect, useState } from "react";
import { myGrades } from "../api/grades";
import PageHeader from "../components/PageHeader";
import { useToast } from "../components/ToastContext";

// Weighted by units: sum(grade * units) / sum(units)
function gpa(rows) {
  const units = rows.reduce((s, r) => s + r.units, 0);
  if (units === 0) return null;
  return rows.reduce((s, r) => s + Number(r.grade) * r.units, 0) / units;
}

export default function MyGradesPage() {
  const { notify } = useToast();

  const [grades, setGrades] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setGrades(await myGrades());
    } catch (err) {
      let nextError;
      if (err.serviceDown || err.status === 503) {
        nextError = {
          message: "Grades are temporarily unavailable. The Grades service may be down. Please try again later.",
          type: "service",
        };
      } else if (err.status === 401) {
        nextError = {
          message: "Your session has expired. Please log in again.",
          type: "auth",
        };
      } else if (err.status === 403) {
        nextError = {
          message: "You don't have permission to view these grades.",
          type: "permission",
        };
      } else if (err.status >= 500) {
        nextError = {
          message: "Something went wrong while retrieving your grades. Please try again later.",
          type: "server",
        };
      } else if (!err.status) {
        nextError = {
          message: "Unable to connect to the server. Please check your connection and try again.",
          type: "network",
        };
      } else {
        nextError = {
          message: "Unable to load your grades. Please try again.",
          type: "unknown",
        };
      }
      setError(nextError);
      notify({ type: "error", text: nextError.message });
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  // Group by term, newest term first
  const terms = [...new Set(grades.map((g) => g.term))].sort().reverse();
  const overall = gpa(grades);

  return (
    <>
      <PageHeader
        title="My grades"
        action={
          overall !== null && (
            // Big cumulative GPA at the top right of the page
            <div className="stat">
              <div className="stat-value">{overall.toFixed(2)}</div>
              <div className="stat-label">Cumulative GPA</div>
            </div>
          )
        }
      />

      {loading && <p className="muted">Loading grades…</p>}
      {!loading && error && (
        <div className="notice notice-error" role="alert">
          <h3>
            {error.type === "service"
              ? "Grades service unavailable"
              : error.type === "auth"
              ? "Session expired"
              : error.type === "permission"
              ? "Access denied"
              : error.type === "network"
              ? "Connection problem"
              : "Unable to load grades"}
          </h3>

          <p>{error.message}</p>

          <button className="btn btn-small" onClick={load}>
            Try again
          </button>
        </div>
      )}
      {!loading && !error && grades.length === 0 && <p className="muted">No grades posted yet.</p>}

      {!loading &&
        !error &&
        terms.map((term) => {
          const rows = grades.filter((g) => g.term === term);
          const units = rows.reduce((s, r) => s + r.units, 0);
          return (
            <section className="term" key={term}>
              <div className="term-head">
                <h2>{term}</h2>
              </div>
              <div className="table-wrap">
                <table className="grades-table">
                  <colgroup>
                    <col className="col-code" />
                    <col />
                    <col className="col-num" />
                    <col className="col-num" />
                  </colgroup>
                  <thead>
                    <tr>
                      <th>Course</th>
                      <th>Title</th>
                      <th className="num">Units</th>
                      <th className="num">Grade</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((g) => (
                      <tr key={g.code}>
                        <td className="mono">{g.code}</td>
                        <td>{g.title}</td>
                        <td className="num mono">{g.units}</td>
                        <td className={`num grade ${Number(g.grade) === 0 ? "grade-fail" : ""}`}>
                          {Number(g.grade).toFixed(1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="table-foot">
                  <span>Term GPA</span>
                  <span className="mono">
                    {gpa(rows) !== null ? gpa(rows).toFixed(2) : "N/A"} ({units} units)
                  </span>
                </div>
              </div>
            </section>
          );
        })}
    </>
  );
}
