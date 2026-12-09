import { useCallback, useEffect, useState } from "react";
import { facultyCourses, roster, uploadGrades } from "../api/grades";
import PageHeader from "../components/PageHeader";
import { useToast } from "../components/ToastContext";
import { compareByLastName, formatName } from "../utils/names";

const GRADE_OPTIONS = ["4.0", "3.5", "3.0", "2.5", "2.0", "1.5", "1.0", "0.0"];

// Turns what the faculty typed ("4", "3.50", " 2.5 ") into "4.0" / "3.5" / "2.5".
// Returns null if it isn't a valid grade.
function normalizeGrade(text) {
  const trimmed = String(text).trim();
  if (trimmed === "" || isNaN(Number(trimmed))) return null;
  const fixed = Number(trimmed).toFixed(1);
  return GRADE_OPTIONS.includes(fixed) ? fixed : null;
}

function getFriendlyError(err, action) {
  if (err.serviceDown || err.status === 503) {
    return {
      type: "service",
      title: "Grades service unavailable",
      message: `The Grades service is temporarily unavailable. Your ${action} could not be completed. Please try again later.`,
    };
  }

  if (err.status === 401) {
    return {
      type: "auth",
      title: "Session expired",
      message: "Your session has expired. Please log in again.",
    };
  }

  if (err.status === 403) {
    return {
      type: "permission",
      title: "Access denied",
      message: "You don't have permission to perform this action.",
    };
  }

  if (err.status === 404) {
    return {
      type: "notFound",
      title: "Resource not found",
      message: "The requested course or Grades endpoint could not be found. Please check the selected course or contact the administrator.",
    };
  }

  if (err.status === 400) {
    return {
      type: "validation",
      title: "Invalid information",
      message: err.message || "Please check the grade information and try again.",
    };
  }

  if (err.status === 409) {
    return {
      type: "conflict",
      title: "Unable to save grades",
      message: err.message || "Some grades may have already been submitted or changed. Please refresh the class list and try again.",
    };
  }

  if (err.status >= 500) {
    return {
      type: "server",
      title: "Server error",
      message: `Something went wrong while ${action}. Please try again later.`,
    };
  }

  if (!err.status) {
    return {
      type: "network",
      title: "Connection problem",
      message: "Unable to connect to the server. Please check your connection and try again.",
    };
  }

  return {
    type: "unknown",
    title: "Something went wrong",
    message: "Unable to complete the request. Please try again.",
  };
}

export default function UploadGradesPage() {
  const { notify } = useToast();

  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState("");
  const [coursesError, setCoursesError] = useState(null);

  const [students, setStudents] = useState([]);
  const [edits, setEdits] = useState({}); // student_id -> new grade (string)
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [saving, setSaving] = useState(false);

  const loadCourses = useCallback(async () => {
    setCoursesError(null);
    try {
      const list = await facultyCourses();
      setCourses(list);
      if (list.length > 0) setCourseId((current) => current || String(list[0].id));
    } catch (err) {
      const friendly = getFriendlyError(err, "loading your courses");
      setCoursesError(friendly);
      notify({ type: "error", text: `${friendly.title}: ${friendly.message}` });
    }
  }, [notify]);

  const loadRoster = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    setError(null);
    setEdits({});
    try {
      setStudents((await roster(Number(courseId))).sort(compareByLastName));
    } catch (err) {
      const friendly = getFriendlyError(err, "loading the class list");
      setError(friendly);
      notify({ type: "error", text: `${friendly.title}: ${friendly.message}` });
    } finally {
      setLoading(false);
    }
  }, [courseId, notify]);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  useEffect(() => {
    loadRoster();
  }, [loadRoster]);

  const savedGrade = (s) => (s?.grade === null || s?.grade === undefined ? "" : Number(s.grade).toFixed(1));

  // Typed values that aren't a valid grade (e.g. "5" or "abc")
  const invalid = Object.entries(edits).filter(([, text]) => text.trim() !== "" && normalizeGrade(text) === null);

  // Valid grades that are different from what's saved
  const changed = Object.entries(edits)
    .map(([id, text]) => [id, normalizeGrade(text)])
    .filter(([id, grade]) => grade !== null && grade !== savedGrade(students.find((st) => String(st.student_id) === id)));

  async function handleSave() {
    setSaving(true);
    try {
      // student_id is the 8-digit ID number (a string), so it's sent as-is
      const entries = changed.map(([student_id, grade]) => ({ student_id, grade: Number(grade) }));
      const { saved } = await uploadGrades(Number(courseId), entries);
      notify({ type: "success", text: `Saved ${saved} ${saved === 1 ? "grade" : "grades"}.` });
      setStudents((await roster(Number(courseId))).sort(compareByLastName));
      setEdits({});
    } catch (err) {
      const friendlyError = getFriendlyError(err, "saving grades");
      notify({
        type: "error",
        text: `${friendlyError.title}: ${friendlyError.message} Your entries are still here.`,
      });
    } finally {
      setSaving(false);
    }
  }

  const course = courses.find((c) => String(c.id) === courseId);

  return (
    <>
      <PageHeader
        title="Upload grades"
        description={courses[0]?.term}
      />

      {coursesError && (
        <div className="notice notice-error" role="alert">
          <h3>{coursesError.title}</h3>
          <p>{coursesError.message}</p>
          <button className="btn btn-small" onClick={loadCourses}>
            Try again
          </button>
        </div>
      )}

      {!coursesError && (
        <div className="controls">
          <div className="field">
            <label htmlFor="course">Section</label>
            <select id="course" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} {c.section}: {c.title}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      <div className="section">
        {loading && <p className="muted">Loading class list…</p>}
        {!loading && error && (
          <div className="notice notice-error" role="alert">
            <h3>{error.title}</h3>
            <p>{error.message}</p>
            <button className="btn btn-small" onClick={loadRoster}>
              Try again
            </button>
          </div>
        )}

        {!loading && !error && course && (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>ID number</th>
                    <th>Name</th>
                    <th>Saved grade</th>
                    <th>New grade</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((s) => {
                    const saved = savedGrade(s);
                    const value = edits[s.student_id] ?? saved;
                    const isInvalid = value.trim() !== "" && normalizeGrade(value) === null;
                    const isChanged = !isInvalid && normalizeGrade(value) !== null && normalizeGrade(value) !== saved;
                    return (
                      <tr key={s.student_id}>
                        <td className="mono">{s.student_id}</td>
                        <td>{formatName(s, "list")}</td>
                        <td className="mono muted">{saved || "None"}</td>
                        <td>
                          {/* Type a grade or pick one from the list */}
                          <input
                            className={`grade-select ${isInvalid ? "invalid" : isChanged ? "changed" : ""}`}
                            list="grade-options"
                            inputMode="decimal"
                            placeholder="-"
                            value={value}
                            onChange={(e) => setEdits((prev) => ({ ...prev, [s.student_id]: e.target.value }))}
                            onBlur={() => {
                              const normalized = normalizeGrade(value);
                              if (normalized) setEdits((prev) => ({ ...prev, [s.student_id]: normalized }));
                            }}
                            aria-label={`Grade for ${formatName(s)}`}
                            aria-invalid={isInvalid}
                          />
                        </td>
                      </tr>
                    );
                  })}
                  {students.length === 0 && (
                    <tr>
                      <td colSpan="4" className="muted">
                        No students enrolled in this section.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              <datalist id="grade-options">
                {GRADE_OPTIONS.map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>
            </div>

            <div className="save-bar">
              <button className="btn btn-primary" onClick={handleSave} disabled={saving || changed.length === 0 || invalid.length > 0}>
                {saving ? "Saving…" : "Save grades"}
              </button>
              {invalid.length > 0 ? (
                <span className="error-text">Grades must be one of: {GRADE_OPTIONS.join(", ")}.</span>
              ) : (
                <span className="muted">
                  {changed.length === 0
                    ? "No changes yet."
                    : `${changed.length} ${changed.length === 1 ? "grade" : "grades"} changed.`}
                </span>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
}
