// SCHEDULE PAGE: the logged-in user's weekly classes for the current term.
// Students see the classes they're enrolled in; faculty see the classes they teach.
// Data comes from the Schedule node. If that node is down, only this page
// shows "unavailable"; the rest of the app keeps working.
import { useCallback, useEffect, useState } from "react";
import { mySchedule } from "../api/schedule";
import { useAuth } from "../auth/AuthContext";
import PageHeader from "../components/PageHeader";
import { useToast } from "../components/ToastContext";
import { ScheduleCells, roomLabel } from "../utils/schedule";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const PX_PER_HOUR = 56; // height of one hour in the grid

// "09:15" -> 555 (minutes since midnight)
const toMinutes = (time) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

// Groups the meetings into one row per class, for the table.
// Each class keeps its own meetings; ScheduleCells turns them into the Schedule and Room columns.
function groupByClass(meetings) {
  const classes = [];
  for (const m of meetings) {
    let cls = classes.find((c) => c.course_id === m.course_id);
    if (!cls) {
      cls = { ...m, meetings: [] };
      classes.push(cls);
    }
    cls.meetings.push(m);
  }
  return classes.sort((a, b) => a.code.localeCompare(b.code));
}

export default function SchedulePage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const isStudent = user.role === "student";

  const [data, setData] = useState({ term: "", meetings: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await mySchedule());
    } catch (err) {
      let nextError;
      if (err.serviceDown || err.status === 503) {
        nextError = {
          type: "service",
          message: "Your schedule is temporarily unavailable. The Schedule service may be down. Please try again later.",
        };
      } else if (err.status === 401) {
        nextError = {
          type: "auth",
          message: "Your session has expired. Please log in again.",
        };
      } else if (err.status === 403) {
        nextError = {
          type: "permission",
          message: "You don't have permission to view this schedule.",
        };
      } else if (err.status === 404) {
        nextError = {
          type: "notFound",
          message: "The schedule endpoint could not be found. Please contact the administrator.",
        };
      } else if (err.status >= 500) {
        nextError = {
          type: "server",
          message: "Something went wrong while retrieving your schedule. Please try again later.",
        };
      } else if (!err.status) {
        nextError = {
          type: "network",
          message: "Unable to connect to the server. Please check your internet connection and try again.",
        };
      } else {
        nextError = {
          type: "unknown",
          message: "Unable to load your schedule. Please try again.",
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

  const { term, meetings } = data;
  const classes = groupByClass(meetings);

  // Grid hours: from the earliest class start to the latest class end (at least 8:00 to 17:00)
  const firstHour = Math.min(8, ...meetings.map((m) => Math.floor(toMinutes(m.start_time) / 60)));
  const lastHour = Math.max(17, ...meetings.map((m) => Math.ceil(toMinutes(m.end_time) / 60)));
  const hours = Array.from({ length: lastHour - firstHour }, (_, i) => firstHour + i);

  return (
    <>
      <PageHeader
        title="My schedule"
        description={term}
      />

      {loading && <p className="muted">Loading schedule…</p>}
      {!loading && error && (
        <div className="notice notice-error" role="alert">
          <h3>
            {error.type === "service"
              ? "Schedule service unavailable"
              : error.type === "auth"
              ? "Session expired"
              : error.type === "permission"
              ? "Access denied"
              : error.type === "notFound"
              ? "Schedule endpoint not found"
              : error.type === "network"
              ? "Connection problem"
              : "Unable to load schedule"}
          </h3>

          <p>{error.message}</p>

          <button className="btn btn-small" onClick={load}>
            Try again
          </button>
        </div>
      )}
      {!loading && !error && meetings.length === 0 && (
        <p className="muted">{isStudent ? "You're not enrolled in any classes this term." : "You have no classes this term."}</p>
      )}

      {!loading && !error && meetings.length > 0 && (
        <>
          {/* Weekly grid: one column per day, classes placed by their start and end time */}
          <div className="week" style={{ "--hours": hours.length, "--px-per-hour": `${PX_PER_HOUR}px` }}>
            <div className="week-times">
              {hours.map((h) => (
                <div key={h} className="week-time">
                  {String(h).padStart(2, "0")}:00
                </div>
              ))}
            </div>
            {DAYS.map((day) => (
              <div key={day} className="week-day">
                <div className="week-day-name">{day}</div>
                <div className="week-day-body">
                  {meetings
                    .filter((m) => m.day === day)
                    .map((m) => {
                      const top = ((toMinutes(m.start_time) - firstHour * 60) / 60) * PX_PER_HOUR;
                      const height = ((toMinutes(m.end_time) - toMinutes(m.start_time)) / 60) * PX_PER_HOUR;
                      return (
                        <div
                          key={`${m.course_id}-${m.day}-${m.start_time}`}
                          className={`week-class ${m.room ? "" : "online"}`}
                          style={{ top, height }}
                          title={`${m.code} ${m.section}: ${m.title}`}
                        >
                          <strong>
                            {m.code} {m.section}
                          </strong>
                          <span>
                            {m.start_time}-{m.end_time}
                          </span>
                          <span>{roomLabel(m.room, m.modality)}</span>
                        </div>
                      );
                    })}
                </div>
              </div>
            ))}
          </div>

          {/* One row per class (same columns as the Courses page). Schedule has one line per
              meeting. Room shows the room once (centered) if it's the same for every meeting;
              otherwise one line per meeting, lined up with its schedule line. */}
          <div className="section table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Course</th>
                  <th>Section</th>
                  <th>Modality</th>
                  <th>Schedule</th>
                  <th>Room</th>
                  {isStudent && <th>Faculty</th>}
                </tr>
              </thead>
              <tbody>
                {classes.map((c) => (
                  <tr key={c.course_id}>
                    <td>
                      <div className="mono">{c.code}</div>
                      <div className="muted">{c.title}</div>
                    </td>
                    <td className="mono">{c.section}</td>
                    <td>{c.modality}</td>
                    <ScheduleCells meetings={c.meetings} modality={c.modality} />
                    {isStudent && <td>{c.faculty_name}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
