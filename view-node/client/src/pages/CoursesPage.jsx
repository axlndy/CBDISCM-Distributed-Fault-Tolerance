import { useCallback, useEffect, useState } from "react";
import { listCourses } from "../api/courses";
import { enroll, myEnrollments } from "../api/enrollments";
import { useAuth } from "../auth/AuthContext";
import PageHeader from "../components/PageHeader";
import SeatsBar from "../components/SeatsBar";
import ServiceDown from "../components/ServiceDown";
import { useToast } from "../components/ToastContext";
import { ScheduleCells } from "../utils/schedule";

function formatCourseSchedule(course) {
  if (!course) return "";
  if (course.schedule) return course.schedule;
  if (Array.isArray(course.meetings) && course.meetings.length > 0) {
    return course.meetings.map((m) => `${m.day} ${m.start_time}-${m.end_time}`).join(", ");
  }
  return "";
}

export default function CoursesPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const isStudent = user.role === "student";

  const [courses, setCourses] = useState([]);
  const [openOnly, setOpenOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Enrollment comes from a different node, so it fails on its own
  const [enrolledIds, setEnrolledIds] = useState(new Set());
  const [enrollError, setEnrollError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [confirmCourse, setConfirmCourse] = useState(null);

  const loadCourses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setCourses(await listCourses({ openOnly }));
    } catch (err) {
      setError(err);
      notify({
        type: "error",
        text:
          err.serviceDown || err.status === 503
            ? "Course service is currently unavailable. Please try again later."
            : err.message || "Unable to load courses. Please try again.",
      });
    } finally {
      setLoading(false);
    }
  }, [openOnly, notify]);

  const loadEnrollments = useCallback(async () => {
    if (!isStudent) return;
    setEnrollError(null);
    try {
      const rows = await myEnrollments();
      setEnrolledIds(new Set(rows.map((r) => r.course_id)));
    } catch (err) {
      setEnrollError(err);
      notify({
        type: "error",
        text:
          err.serviceDown || err.status === 503
            ? "Enrollment service is unavailable. You can still browse available courses."
            : "We couldn't retrieve your enrollment records. Please try again.",
      });
    }
  }, [isStudent, notify]);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  useEffect(() => {
    loadEnrollments();
  }, [loadEnrollments]);

  useEffect(() => {
    if (!confirmCourse) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && busyId === null) setConfirmCourse(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmCourse, busyId]);

  async function handleConfirmEnroll() {
    if (!confirmCourse) return;
    const course = confirmCourse;

    setBusyId(course.id);
    try {
      await enroll(course.id);
      setConfirmCourse(null);
      notify({ type: "success", text: `You're enrolled in ${course.code} ${course.section}.` });
      await Promise.all([loadCourses(), loadEnrollments()]);
    } catch (err) {
      let errorMessage;

      if (err.serviceDown || err.status === 503) {
        errorMessage = err.message || "Enrollment service is currently unavailable. Please try again later.";
      } else if (err.status === 400) {
        errorMessage = err.message || "Invalid enrollment request.";
      } else if (err.status === 409) {
        errorMessage = err.message || "You are already enrolled in this course.";
      } else if (err.status === 404) {
        errorMessage = "The selected course could not be found.";
      } else {
        errorMessage = "We couldn't complete your enrollment. Please try again.";
      }

      setConfirmCourse(null);
      notify({
        type: "error",
        text: errorMessage,
      });
    } finally {
      setBusyId(null);
    }
  }

  const term = courses[0]?.term;
  const enrolledUnits = courses.filter((c) => enrolledIds.has(c.id)).reduce((sum, c) => sum + c.units, 0);
  const confirmSchedule = formatCourseSchedule(confirmCourse);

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
                        <button className="btn btn-small" onClick={() => setConfirmCourse(c)} disabled={busyId !== null}>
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

      {confirmCourse && (
        <div
          className="modal-backdrop"
          onClick={() => {
            if (busyId === null) setConfirmCourse(null);
          }}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-enroll-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="confirm-enroll-title">Confirm enrollment</h3>
            <p>Are you sure you want to enroll in this section?</p>
            <div className="modal-meta">
              <div className="mono">
                <strong>
                  {confirmCourse.code} {confirmCourse.section}
                </strong>
              </div>
              <div>{confirmCourse.title}</div>
              <div className="muted">
                {confirmCourse.units} {confirmCourse.units === 1 ? "unit" : "units"}
                {confirmSchedule ? ` · ${confirmSchedule}` : ""}
                {confirmCourse.faculty_name ? ` · ${confirmCourse.faculty_name}` : ""}
              </div>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn"
                onClick={() => setConfirmCourse(null)}
                disabled={busyId !== null}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleConfirmEnroll}
                disabled={busyId !== null}
              >
                {busyId === confirmCourse.id ? "Enrolling…" : "Confirm enrollment"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
