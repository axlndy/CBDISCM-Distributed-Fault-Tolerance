import { useCallback, useEffect, useState } from "react";
import { listCourses } from "../api/courses";
import { enroll, myEnrollments } from "../api/enrollments";
import { useAuth } from "../auth/AuthContext";
import PageHeader from "../components/PageHeader";
import SeatsBar from "../components/SeatsBar";
import ServiceDown from "../components/ServiceDown";
import { ScheduleCells } from "../utils/schedule";

export default function CoursesPage() {
  const { user } = useAuth();
  const isStudent = user.role === "student";

  const [courses, setCourses] = useState([]);
  const [openOnly, setOpenOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Enrollment comes from a different node, so it fails on its own
  const [enrolledIds, setEnrolledIds] = useState(new Set());
  const [enrollError, setEnrollError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [message, setMessage] = useState(null);

  const loadCourses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setCourses(await listCourses({ openOnly }));
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [openOnly]);

  const loadEnrollments = useCallback(async () => {
    if (!isStudent) return;
    setEnrollError(null);
    try {
      const rows = await myEnrollments();
      setEnrolledIds(new Set(rows.map((r) => r.course_id)));
    } catch (err) {
      setEnrollError(err);
    }
  }, [isStudent]);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  useEffect(() => {
    loadEnrollments();
  }, [loadEnrollments]);

  async function handleEnroll(course) {
    const confirmed = window.confirm(
      `Confirm enrollment in ${course.code} ${course.section} (${course.title} — ${course.units} units, ${course.schedule})?`
    );
    if (!confirmed) return;

    setBusyId(course.id);
    setMessage(null);
    try {
      await enroll(course.id);
      setMessage({ type: "success", text: `You're enrolled in ${course.code} ${course.section}.` });
      await Promise.all([loadCourses(), loadEnrollments()]);
    } catch (err) {
      let errorMessage;

      if (err.serviceDown) {
        errorMessage = "Enrollment service is currently unavailable. Please try again later.";
      } else if (err.status === 400) {
        errorMessage = err.message || "Invalid enrollment request.";
      } else if (err.status === 409) {
        errorMessage = err.message || "You are already enrolled in this course.";
      } else if (err.status === 404) {
        errorMessage = "The selected course could not be found.";
      } else {
        errorMessage = "We couldn't complete your enrollment. Please try again.";
      }

      setMessage({
        type: "error",
        text: errorMessage,
      });
    } finally {
      setBusyId(null);
    }
  }

  const term = courses[0]?.term;
  const enrolledUnits = courses.filter((c) => enrolledIds.has(c.id)).reduce((sum, c) => sum + c.units, 0);

  return (
    <>
      <PageHeader
        title="Courses"
        description={term}
        action={
          <label className="check">
            <input type="checkbox" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} />
            Open sections with seats only
          </label>
        }
      />

      {message && (
        <div className={`notice notice-${message.type}`} role="status">
          {message.text}
        </div>
      )}

      {isStudent && enrollError && (
        <div className="notice notice-error" role="alert">
          <h3>
            {enrollError.serviceDown
              ? "Enrollment service is unavailable"
              : "Unable to load your enrollment information"}
          </h3>

          <p>
            {enrollError.serviceDown
              ? "You can still browse available courses. Please try again later."
              : "We couldn't retrieve your enrollment records. Please try again."}
          </p>

          <button className="btn btn-small" onClick={loadEnrollments}>
            Try again
          </button>
        </div>
      )}

      {loading && <p className="muted">Loading courses…</p>}
      {!loading && error && <ServiceDown error={error} onRetry={loadCourses} />}

      {!loading && !error && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Course</th>
                <th>Section</th>
                <th className="num">Units</th>
                <th>Modality</th>
                <th>Schedule</th>
                <th>Room</th>
                <th>Faculty</th>
                <th>Seats taken</th>
                <th>{isStudent ? "" : "Status"}</th>
              </tr>
            </thead>
            <tbody>
              {courses.map((c) => {
                const full = c.enrolled_count >= c.capacity;
                const enrolled = enrolledIds.has(c.id);
                return (
                  <tr key={c.id}>
                    <td>
                      <div className="mono">{c.code}</div>
                      <div className="muted">{c.title}</div>
                    </td>
                    <td className="mono">{c.section}</td>
                    <td className="num">{c.units}</td>
                    <td>{c.modality}</td>
                    <ScheduleCells meetings={c.meetings} modality={c.modality} />
                    <td>{c.faculty_name}</td>
                    <td>
                      <SeatsBar taken={c.enrolled_count} capacity={c.capacity} />
                    </td>
                    <td>
                      {enrolled ? (
                        <span className="tag tag-enrolled">Enrolled</span>
                      ) : !c.is_open ? (
                        <span className="tag tag-closed">Closed</span>
                      ) : full ? (
                        <span className="tag tag-full">Full</span>
                      ) : isStudent && !enrollError ? (
                        <button className="btn btn-small" onClick={() => handleEnroll(c)} disabled={busyId !== null}>
                          {busyId === c.id ? "Enrolling…" : "Enroll"}
                        </button>
                      ) : (
                        <span className="tag tag-open">Open</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {courses.length === 0 && (
                <tr>
                  <td colSpan="9" className="muted">
                    No sections match.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          {isStudent && !enrollError && (
            <div className="table-foot">
              <span>Enrolled this term</span>
              <span className="mono">
                {enrolledIds.size} {enrolledIds.size === 1 ? "section" : "sections"} ({enrolledUnits} units)
              </span>
            </div>
          )}
        </div>
      )}
    </>
  );
}