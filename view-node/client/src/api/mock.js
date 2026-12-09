// MOCK DATA: only used when running `npm run dev:mock`.
// Lets the UI be built and checked before the Auth, Enrollment and Grades nodes exist.
// Matches the sample data in db/init.sql. Everything resets when the page is refreshed.
//
// Test accounts (mock only, password "password"):
//   student  12412345 (Juan Dela Cruz)
//   faculty  20050117 (Maria Santos)

const wait = (ms = 250) => new Promise((r) => setTimeout(r, ms));

const CURRENT_TERM = "AY 2026-2027, Term 1";

const users = [
  { id_number: "20050117", first_name: "Maria", middle_name: "Cruz", last_name: "Santos", suffix: null, role: "faculty" },
  { id_number: "20080342", first_name: "Jose", middle_name: "Lim", last_name: "Reyes", suffix: null, role: "faculty" },
  { id_number: "12412345", first_name: "Juan", middle_name: "Santos", last_name: "Dela Cruz", suffix: null, role: "student" },
  { id_number: "12354321", first_name: "Ana", middle_name: null, last_name: "Villanueva", suffix: null, role: "student" },
  { id_number: "12510001", first_name: "Carlos", middle_name: "Garcia", last_name: "Mendoza", suffix: "Jr.", role: "student" },
];

// Current-term sections (what the Course node returns)
const courses = [
  { id: 1, code: "CBDISCM", title: "Distributed Computing", section: "S11", units: 3, modality: "Hybrid", capacity: 40, enrolled_count: 12, is_open: true, faculty_id: "20050117", faculty_name: "Maria Santos", schedule: "MW 09:15-10:45", term: CURRENT_TERM },
  { id: 2, code: "STDISCM", title: "Parallel Computing", section: "S12", units: 3, modality: "Full F2F", capacity: 35, enrolled_count: 35, is_open: true, faculty_id: "20050117", faculty_name: "Maria Santos", schedule: "TH 11:00-12:30", term: CURRENT_TERM },
  { id: 3, code: "CSOPESY", title: "Operating Systems", section: "S11", units: 3, modality: "Full Online", capacity: 40, enrolled_count: 37, is_open: true, faculty_id: "20080342", faculty_name: "Jose Reyes", schedule: "MW 12:45-14:15", term: CURRENT_TERM },
  { id: 4, code: "CSADPRG", title: "Advanced Programming", section: "S13", units: 3, modality: "Full F2F", capacity: 30, enrolled_count: 5, is_open: true, faculty_id: "20080342", faculty_name: "Jose Reyes", schedule: "TH 14:30-16:00", term: CURRENT_TERM },
  { id: 5, code: "CCPROG3", title: "Object-Oriented Programming", section: "S15", units: 3, modality: "Hybrid", capacity: 40, enrolled_count: 18, is_open: false, faculty_id: "20050117", faculty_name: "Maria Santos", schedule: "MW 16:15-17:45", term: CURRENT_TERM },
];

const enrollments = [
  { student_id: "12412345", course_id: 1 },
  { student_id: "12510001", course_id: 1 },
];

const grades = [
  { student_id: "12412345", code: "CCPROG2", title: "Programming with Structured Data Types", units: 3, term: "AY 2025-2026, Term 2", grade: 3.0 },
  { student_id: "12412345", code: "CSARCH1", title: "Computer Architecture 1", units: 3, term: "AY 2025-2026, Term 2", grade: 2.5 },
  { student_id: "12412345", code: "MTH101A", title: "Discrete Mathematics", units: 3, term: "AY 2025-2026, Term 2", grade: 0.0 },
  { student_id: "12412345", code: "CCPROG3", title: "Object-Oriented Programming", units: 3, term: "AY 2025-2026, Term 3", grade: 3.5 },
  { student_id: "12412345", code: "CSALGCM", title: "Algorithms and Complexity", units: 3, term: "AY 2025-2026, Term 3", grade: 4.0 },
  { student_id: "12412345", code: "CCDSTRU", title: "Data Structures", units: 3, term: "AY 2025-2026, Term 3", grade: 3.0 },
];

// Class meetings per current-term course (same as course_schedules in db/init.sql)
const courseMeetings = {
  1: [{ day: "Mon", start_time: "09:15", end_time: "10:45", room: "GK 304" }, { day: "Wed", start_time: "09:15", end_time: "10:45", room: "" }],
  2: [{ day: "Tue", start_time: "11:00", end_time: "12:30", room: "GK 210" }, { day: "Thu", start_time: "11:00", end_time: "12:30", room: "GK 210" }],
  3: [{ day: "Mon", start_time: "12:45", end_time: "14:15", room: "" }, { day: "Wed", start_time: "12:45", end_time: "14:15", room: "" }],
  4: [{ day: "Tue", start_time: "14:30", end_time: "16:00", room: "GK 306" }, { day: "Thu", start_time: "14:30", end_time: "16:00", room: "GK 306" }],
  5: [{ day: "Mon", start_time: "16:15", end_time: "17:45", room: "AG 1203" }, { day: "Wed", start_time: "16:15", end_time: "17:45", room: "" }],
};
const DAY_ORDER = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// course_id -> { student_id -> grade }
const uploaded = {};

let currentUser = null;

function requireUser() {
  if (!currentUser) {
    const err = new Error("Please log in again.");
    err.status = 401;
    throw err;
  }
  return currentUser;
}

export const mock = {
  async login(id_number, password) {
    await wait();
    const user = users.find((u) => u.id_number === id_number);
    if (!user || password !== "password") {
      const err = new Error("Wrong ID number or password.");
      err.status = 401;
      throw err;
    }
    currentUser = user;
    return { token: `mock-token-${user.id_number}`, user };
  },

  async me(token) {
    await wait(50);
    const id = String(token).replace("mock-token-", "");
    currentUser = users.find((u) => u.id_number === id) || null;
    if (!currentUser) throw new Error("Session expired.");
    return currentUser;
  },

  async logout() {
    await wait(50);
    currentUser = null;
    return { ok: true };
  },

  async listCourses({ openOnly }) {
    await wait();
    return courses
      .filter((c) => !openOnly || (c.is_open && c.enrolled_count < c.capacity))
      // Faculty only see their own sections (same as the real gateway)
      .filter((c) => currentUser?.role !== "faculty" || c.faculty_id === currentUser.id_number)
      .map((c) => ({ ...c, meetings: courseMeetings[c.id] || [] }))
      // Same order as the Course node: earliest class start first, then course code
      .sort((a, b) => {
        const start = (c) => (c.meetings.length ? c.meetings.map((m) => m.start_time).sort()[0] : "99:99");
        return start(a).localeCompare(start(b)) || a.code.localeCompare(b.code) || a.section.localeCompare(b.section);
      });
  },

  async myEnrollments() {
    await wait();
    const user = requireUser();
    return enrollments.filter((e) => e.student_id === user.id_number).map((e) => ({ ...e }));
  },

  async enroll(course_id) {
    await wait(400);
    const user = requireUser();
    const course = courses.find((c) => c.id === course_id);
    if (!course) throw new Error("Course not found.");
    if (!course.is_open) throw new Error(`${course.code} is closed for enrollment.`);
    if (course.enrolled_count >= course.capacity) throw new Error(`${course.code} ${course.section} is already full.`);
    if (enrollments.some((e) => e.student_id === user.id_number && e.course_id === course_id)) {
      throw new Error(`You're already enrolled in ${course.code}.`);
    }
    course.enrolled_count += 1;
    const enrollment = { student_id: user.id_number, course_id };
    enrollments.push(enrollment);
    return enrollment;
  },

  async myGrades() {
    await wait();
    const user = requireUser();
    return grades.filter((g) => g.student_id === user.id_number);
  },

  async facultyCourses() {
    await wait();
    const user = requireUser();
    return courses.filter((c) => c.faculty_id === user.id_number);
  },

  async roster(course_id) {
    await wait();
    const saved = uploaded[course_id] || {};
    return enrollments
      .filter((e) => e.course_id === course_id)
      .map((e) => users.find((u) => u.id_number === e.student_id))
      .map((s) => ({
        student_id: s.id_number,
        first_name: s.first_name,
        middle_name: s.middle_name,
        last_name: s.last_name,
        suffix: s.suffix,
        grade: saved[s.id_number] ?? null,
      }));
  },

  async mySchedule() {
    await wait();
    const user = requireUser();
    const myCourses =
      user.role === "student"
        ? courses.filter((c) => enrollments.some((e) => e.student_id === user.id_number && e.course_id === c.id))
        : courses.filter((c) => c.faculty_id === user.id_number);
    const meetings = myCourses
      .flatMap((c) =>
        (courseMeetings[c.id] || []).map((m) => ({
          course_id: c.id,
          code: c.code,
          title: c.title,
          section: c.section,
          modality: c.modality,
          faculty_name: c.faculty_name,
          ...m,
        }))
      )
      .sort((a, b) => DAY_ORDER.indexOf(a.day) - DAY_ORDER.indexOf(b.day) || a.start_time.localeCompare(b.start_time));
    return { term: CURRENT_TERM, meetings };
  },

  async uploadGrades(course_id, entries) {
    await wait(400);
    uploaded[course_id] = uploaded[course_id] || {};
    entries.forEach((e) => {
      uploaded[course_id][e.student_id] = e.grade;
    });
    return { saved: entries.length };
  },
};
