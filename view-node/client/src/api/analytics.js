import { api, MOCK } from "./client";

export const studentAnalytics = () =>
  MOCK
    ? Promise.resolve({
        has_gpa: true,
        cumulative_gpa: 3.5,
        total_units_completed: 18,
        total_courses_graded: 6,
        current_term_units: 9,
        current_term_courses: 3,
        first_honors_terms: 1,
        second_honors_terms: 1,
        terms: [],
        grade_distribution: [],
      })
    : api("GET", "/analytics/me");

export const facultyAnalytics = () =>
  MOCK
    ? Promise.resolve({
        current_term: "AY 2026-2027, Term 1",
        total_sections: 2,
        total_enrolled: 20,
        total_capacity: 60,
        total_graded: 5,
        has_overall_average: true,
        overall_average: 3.4,
        sections: [],
        overall_distribution: [],
      })
    : api("GET", "/analytics/faculty");

export async function getNodeHealth() {
  if (MOCK) {
    return {
      checked_at: new Date().toISOString(),
      nodes: [
        { id: "auth", label: "Auth", up: true },
        { id: "course", label: "Courses", up: true },
        { id: "enrollment", label: "Enrollment", up: true },
        { id: "grades", label: "Grades", up: true },
        { id: "schedule", label: "Schedule", up: true },
        { id: "analytics", label: "Analytics", up: true },
        { id: "db-primary", label: "DB Primary", up: true },
        { id: "db-replica", label: "DB Replica", up: true },
      ],
    };
  }
  const res = await fetch("/api/health/nodes", { cache: "no-store" });
  if (!res.ok) throw new Error("Health check unavailable");
  return res.json();
}
