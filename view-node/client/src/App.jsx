import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import CoursesPage from "./pages/CoursesPage";

export default function App() {
  return (
    <div className="app">
      <header className="navbar">
        <span className="brand">Online Enrollment</span>
        <nav>
          <NavLink to="/courses">Courses</NavLink>
          {/* Coming next: Login, Enroll, My Grades, Upload Grades */}
        </nav>
      </header>

      <main className="content">
        <Routes>
          <Route path="/" element={<Navigate to="/courses" replace />} />
          <Route path="/courses" element={<CoursesPage />} />
        </Routes>
      </main>
    </div>
  );
}
