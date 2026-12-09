// SCHEDULE PAGE: the logged-in user's weekly classes for the current term.
// Students see the classes they're enrolled in; faculty see the classes they teach.
// Data comes from the Schedule node. If that node is down, only this page
// shows "unavailable"; the rest of the app keeps working.
import { useCallback, useEffect, useState } from "react";
import { mySchedule } from "../api/schedule";
import { useAuth } from "../auth/AuthContext";
import PageHeader from "../components/PageHeader";
import ServiceDown from "../components/ServiceDown";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const PX_PER_HOUR = 56; // height of one hour in the grid
const DAY_LETTER = { Mon: "M", Tue: "T", Wed: "W", Thu: "H", Fri: "F", Sat: "S" }; // DLSU style: H = Thursday

// Room to show: the room, or "Online" for online meetings, or "TBA" for F2F without a room yet
const roomLabel = (m) => m.room || (m.modality === "Full F2F" ? "TBA" : "Online");

// Turns a list of meetings into one row per class, for the table.
// Each meeting becomes one line: { day: "T", time: "14:30-16:00", room: "GK 306" }
// sameRoom = true when every meeting of the class is in the same room (or all online),
// so the Room column can show it once instead of repeating it.
function groupByClass(meetings) {
  const classes = [];
  for (const m of meetings) {
    let cls = classes.find((c) => c.course_id === m.course_id);
    if (!cls) {
      cls = { ...m, lines: [] };
      classes.push(cls);
    }
    cls.lines.push({ day: DAY_LETTER[m.day], time: `${m.start_time}-${m.end_time}`, room: roomLabel(m) });
  }
  for (const cls of classes) {
    cls.sameRoom = cls.lines.every((l) => l.room === cls.lines[0].room);
  }
  return classes.sort((a, b) => a.code.localeCompare(b.code));
}

// "09:15" -> 555 (minutes since midnight)
const toMinutes = (time) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

export default function SchedulePage() {
  const { user } = useAuth();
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
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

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
        description={`${term ? `${term}. ` : ""}${isStudent ? "Classes you're enrolled in." : "Classes you teach."}`}
      />

      {loading && <p className="muted">Loading schedule…</p>}
      {!loading && error && <ServiceDown error={error} onRetry={load} />}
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
                          <span>{roomLabel(m)}</span>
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
                    <td>
                      {c.lines.map((l) => (
                        <div key={l.day + l.time} className="cell-line">
                          {l.day} {l.time}
                        </div>
                      ))}
                    </td>
                    <td>
                      {c.sameRoom ? (
                        <div className={`cell-line ${c.lines[0].room === "Online" ? "muted" : ""}`}>{c.lines[0].room}</div>
                      ) : (
                        c.lines.map((l) => (
                          <div key={l.day + l.time} className={`cell-line ${l.room === "Online" ? "muted" : ""}`}>
                            {l.room}
                          </div>
                        ))
                      )}
                    </td>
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
