// SCHEDULE + ROOM columns, shared by the Courses page and the Schedule page,
// so both pages show schedules exactly the same way.
//
//   Schedule          Room
//   T 14:30-16:00     GK 306      <- same room for every meeting: shown once, centered
//   H 14:30-16:00
//
//   M 09:15-10:45     GK 304      <- different rooms (Hybrid): one per line,
//   W 09:15-10:45     Online         lined up with its meeting

// DLSU-style day letters: H = Thursday
export const DAY_LETTER = { Mon: "M", Tue: "T", Wed: "W", Thu: "H", Fri: "F", Sat: "S" };

// Room to show: the room, or "Online" for online meetings, or "TBA" for F2F without a room yet
export const roomLabel = (room, modality) => room || (modality === "Full F2F" ? "TBA" : "Online");

// meetings: [{ day, start_time, end_time, room }]
// -> { lines: [{ day: "T", time: "14:30-16:00", room: "GK 306" }], sameRoom: true }
export function scheduleLines(meetings = [], modality) {
  const lines = meetings.map((m) => ({
    day: DAY_LETTER[m.day],
    time: `${m.start_time}-${m.end_time}`,
    room: roomLabel(m.room, modality),
  }));
  const sameRoom = lines.length > 0 && lines.every((l) => l.room === lines[0].room);
  return { lines, sameRoom };
}

// Renders the two table cells: <td>Schedule</td><td>Room</td>
export function ScheduleCells({ meetings, modality }) {
  const { lines, sameRoom } = scheduleLines(meetings, modality);
  if (lines.length === 0) {
    return (
      <>
        <td className="muted">TBA</td>
        <td className="muted">TBA</td>
      </>
    );
  }
  const roomClass = (room) => `cell-line ${room === "Online" ? "muted" : ""}`;
  return (
    <>
      <td>
        {lines.map((l) => (
          <div key={l.day + l.time} className="cell-line">
            {l.day} {l.time}
          </div>
        ))}
      </td>
      <td>
        {sameRoom ? (
          <div className={roomClass(lines[0].room)}>{lines[0].room}</div>
        ) : (
          lines.map((l) => (
            <div key={l.day + l.time} className={roomClass(l.room)}>
              {l.room}
            </div>
          ))
        )}
      </td>
    </>
  );
}
