import { useCallback, useEffect, useState } from "react";
import { facultyAnalytics, studentAnalytics } from "../api/analytics";
import { useAuth } from "../auth/AuthContext";
import PageHeader from "../components/PageHeader";
import { useToast } from "../components/ToastContext";

function DistributionBars({ buckets, emptyText }) {
  const total = (buckets || []).reduce((sum, b) => sum + Number(b.count || 0), 0);
  const max = Math.max(1, ...(buckets || []).map((b) => Number(b.count || 0)));

  if (total === 0) {
    return <p className="muted">{emptyText}</p>;
  }

  return (
    <div className="dist-list">
      {buckets.map((b) => {
        const count = Number(b.count || 0);
        const pct = Math.round((count / total) * 100);
        const width = count > 0 ? Math.max(6, Math.round((count / max) * 100)) : 0;
        const isFail = b.grade === "0.0";
        return (
          <div className="dist-row" key={b.grade}>
            <span className={`mono dist-grade ${isFail ? "grade-fail" : ""}`}>{b.grade}</span>
            <div className="dist-track">
              <div
                className={`dist-fill ${isFail ? "dist-fill-fail" : ""}`}
                style={{ width: `${width}%` }}
              />
            </div>
            <span className="mono dist-count">
              {count} ({pct}%)
            </span>
          </div>
        );
      })}
    </div>
  );
}

function standingTagClass(standing) {
  if (standing === "First DL") return "tag tag-enrolled";
  if (standing === "Second DL") return "tag tag-open";
  return "tag tag-closed";
}

export default function AnalyticsPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const isStudent = user.role === "student";

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = isStudent ? await studentAnalytics() : await facultyAnalytics();
      setData(res);
    } catch (err) {
      const nextErr = {
        title: err.serviceDown || err.status === 503 ? "Analytics service unavailable" : "Unable to load analytics",
        message:
          err.serviceDown || err.status === 503
            ? "The Analytics service is temporarily unavailable. Other features continue working normally."
            : err.message || "Something went wrong while loading analytics.",
      };
      setError(nextErr);
      notify({ type: "error", text: nextErr.message });
    } finally {
      setLoading(false);
    }
  }, [isStudent, notify]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <>
      <PageHeader
        title={isStudent ? "Academic analytics" : "Teaching analytics"}
        description={!isStudent ? data?.current_term : undefined}
      />

      {loading && <p className="muted">Loading analytics…</p>}

      {!loading && error && (
        <div className="notice notice-error" role="alert">
          <h3>{error.title}</h3>
          <p>{error.message}</p>
          <button className="btn btn-small" onClick={load}>
            Try again
          </button>
        </div>
      )}

      {!loading && !error && data && isStudent && (
        <>
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-label">Cumulative GPA</div>
              <div className="kpi-value">{data.has_gpa ? Number(data.cumulative_gpa).toFixed(2) : "—"}</div>
              <div className="muted">{data.total_courses_graded} graded courses</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Units Completed</div>
              <div className="kpi-value">{data.total_units_completed}</div>
              <div className="muted">Across {data.terms.length} term(s)</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Current Load</div>
              <div className="kpi-value">{data.current_term_units} units</div>
              <div className="muted">{data.current_term_courses} enrolled section(s)</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Dean&apos;s Lister Terms</div>
              <div className="kpi-value">{data.first_honors_terms + data.second_honors_terms}</div>
              <div className="muted">
                {data.first_honors_terms} First DL · {data.second_honors_terms} Second DL
              </div>
            </div>
          </div>

          <div className="section">
            <h2>Term GPA &amp; Dean&apos;s Lister History</h2>
            {data.terms.length === 0 ? (
              <p className="muted">No graded terms yet.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Term</th>
                      <th className="num">Courses</th>
                      <th className="num">Units</th>
                      <th className="num">Lowest Grade</th>
                      <th className="num">Term GPA</th>
                      <th>Dean&apos;s Lister</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.terms.map((t) => (
                      <tr key={t.term}>
                        <td>{t.term}</td>
                        <td className="num mono">{t.course_count}</td>
                        <td className="num mono">{t.units}</td>
                        <td className={`num mono ${Number(t.lowest_grade) === 0 ? "grade-fail" : ""}`}>
                          {Number(t.lowest_grade).toFixed(1)}
                        </td>
                        <td className="num mono">
                          <strong>{Number(t.term_gpa).toFixed(3)}</strong>
                        </td>
                        <td>
                          <span className={standingTagClass(t.standing)}>{t.standing}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="section">
            <h2>Grade Distribution</h2>
            <div className="analytics-panel">
              <DistributionBars buckets={data.grade_distribution} emptyText="No grades recorded yet." />
            </div>
          </div>
        </>
      )}

      {!loading && !error && data && !isStudent && (
        <>
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-label">Active Sections</div>
              <div className="kpi-value">{data.total_sections}</div>
              <div className="muted">{data.current_term || "Current term"}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Total Students</div>
              <div className="kpi-value">
                {data.total_enrolled} / {data.total_capacity}
              </div>
              <div className="muted">
                {data.total_capacity > 0
                  ? `${Math.round((data.total_enrolled / data.total_capacity) * 100)}% seat utilization`
                  : "No capacity data"}
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Grades Submitted</div>
              <div className="kpi-value">{data.total_graded}</div>
              <div className="muted">
                {data.total_enrolled > 0
                  ? `${Math.round((data.total_graded / data.total_enrolled) * 100)}% of enrolled students`
                  : "No enrolled students"}
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Overall Average</div>
              <div className="kpi-value">
                {data.has_overall_average ? Number(data.overall_average).toFixed(2) : "—"}
              </div>
              <div className="muted">Across graded entries</div>
            </div>
          </div>

          <div className="section">
            <h2>Section Performance</h2>
            {data.sections.length === 0 ? (
              <p className="muted">You have no assigned sections this term.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Section</th>
                      <th className="num">Enrolled</th>
                      <th className="num">Graded</th>
                      <th className="num">Average</th>
                      <th className="num">Pass Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.sections.map((s) => (
                      <tr key={s.course_id}>
                        <td>
                          <div className="mono">
                            {s.code} {s.section}
                          </div>
                          <div className="muted">{s.title}</div>
                        </td>
                        <td className="num mono">
                          {s.enrolled_count}/{s.capacity}
                        </td>
                        <td className="num mono">{s.graded_count}</td>
                        <td className="num mono">
                          {s.has_average ? Number(s.average_grade).toFixed(2) : "—"}
                        </td>
                        <td className="num mono">
                          {s.graded_count > 0 ? `${Number(s.pass_rate).toFixed(0)}%` : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="section">
            <h2>Overall Grade Distribution</h2>
            <div className="analytics-panel">
              <DistributionBars
                buckets={data.overall_distribution}
                emptyText="No grades uploaded for your current sections yet."
              />
            </div>
          </div>
        </>
      )}
    </>
  );
}
