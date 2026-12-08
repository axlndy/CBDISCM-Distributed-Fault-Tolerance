// MOCK DATA: only used when running `npm run dev:mock`.
// Lets the UI be built and checked before the Auth, Enrollment and Grades nodes exist.
// Everything resets when the page is refreshed.
//
// Test accounts (mock only):
//   student  12012345 / password
//   faculty  F001     / password

const wait = (ms = 250) => new Promise((r) => setTimeout(r, ms));

const users = [
  { id: 1, id_number: "F001", name: "Prof. Maria Santos", role: "faculty" },
  { id: 2, id_number: "F002", name: "Prof. Jose Reyes", role: "faculty" },
  { id: 3, id_number: "12012345", name: "Juan Dela Cruz", role: "student" },
  { id: 4, id_number: "12054321", name: "Ana Villanueva", role: "student" },
];

const courses = [
  { id: 1, code: "CBDISCM", title: "Distributed Computing", section: "S11", units: 3, capacity: 40, enrolled_count: 12, is_open: true, faculty_id: 1, faculty_name: "Prof. Maria Santos", schedule: "MW 09:15–10:45" },
  { id: 2, code: "STDISCM", title: "Parallel Computing", section: "S12", units: 3, capacity: 35, enrolled_count: 35, is_open: true, faculty_id: 1, faculty_name: "Prof. Maria Santos", schedule: "TH 11:00–12:30" },
  { id: 3, code: "CSOPESY", title: "Operating Systems", section: "S11", units: 3, capacity: 40, enrolled_count: 37, is_open: true, faculty_id: 2, faculty_name: "Prof. Jose Reyes", schedule: "MW 12:45–14:15" },
  { id: 4, code: "CSADPRG", title: "Advanced Programming", section: "S13", units: 3, capacity: 30, enrolled_count: 5, is_open: true, faculty_id: 2, faculty_name: "Prof. Jose Reyes", schedule: "TH 14:30–16:00" },
  { id: 5, code: "CCPROG3", title: "Object-Oriented Programming", section: "S15", units: 3, capacity: 40, enrolled_count: 18, is_open: false, faculty_id: 1, faculty_name: "Prof. Maria Santos", schedule: "MW 16:15–17:45" },
];

const enrollments = [{ student_id: 3, course_id: 1, term: "AY2026-T1" }];

const grades = [
  { student_id: 3, code: "CCPROG2", title: "Programming with Structured Data Types", units: 3, term: "AY2025-T2", grade: 3.0 },
  { student_id: 3, code: "CSARCH1", title: "Computer Architecture 1", units: 3, term: "AY2025-T2", grade: 2.5 },
  { student_id: 3, code: "MTH101A", title: "Discrete Mathematics", units: 3, term: "AY2025-T2", grade: 0.0 },
  { student_id: 3, code: "CCPROG3", title: "Object-Oriented Programming", units: 3, term: "AY2025-T3", grade: 3.5 },
  { student_id: 3, code: "CSALGCM", title: "Algorithms and Complexity", units: 3, term: "AY2025-T3", grade: 4.0 },
  { student_id: 3, code: "CCDSTRU", title: "Data Structures", units: 3, term: "AY2025-T3", grade: 3.0 },
];

// course_id -> { student_id -> grade }
const uploaded = { 1: {} };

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
    return { token: `mock-token-${user.id}`, user };
  },

  async me(token) {
    await wait(50);
    const id = Number(String(token).replace("mock-token-", ""));
    currentUser = users.find((u) => u.id === id) || null;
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
    return courses.filter((c) => !openOnly || (c.is_open && c.enrolled_count < c.capacity));
  },

  async myEnrollments() {
    await wait();
    const user = requireUser();
    return enrollments.filter((e) => e.student_id === user.id).map((e) => ({ ...e }));
  },

  async enroll(course_id) {
    await wait(400);
    const user = requireUser();
    const course = courses.find((c) => c.id === course_id);
    if (!course) throw new Error("Course not found.");
    if (!course.is_open) throw new Error(`${course.code} is closed for enrollment.`);
    if (course.enrolled_count >= course.capacity) throw new Error(`${course.code} ${course.section} is already full.`);
    if (enrollments.some((e) => e.student_id === user.id && e.course_id === course_id)) {
      throw new Error(`You're already enrolled in ${course.code}.`);
    }
    course.enrolled_count += 1;
    const enrollment = { student_id: user.id, course_id, term: "AY2026-T1" };
    enrollments.push(enrollment);
    return enrollment;
  },

  async myGrades() {
    await wait();
    const user = requireUser();
    return grades.filter((g) => g.student_id === user.id);
  },

  async facultyCourses() {
    await wait();
    const user = requireUser();
    return courses.filter((c) => c.faculty_id === user.id);
  },

  async roster(course_id) {
    await wait();
    const students = users.filter((u) => u.role === "student");
    const saved = uploaded[course_id] || {};
    return students.map((s) => ({
      student_id: s.id,
      id_number: s.id_number,
      name: s.name,
      grade: saved[s.id] ?? null,
    }));
  },

  async uploadGrades(course_id, term, entries) {
    await wait(400);
    uploaded[course_id] = uploaded[course_id] || {};
    entries.forEach((e) => {
      uploaded[course_id][e.student_id] = e.grade;
    });
    return { saved: entries.length };
  },
};
