import { Navigate, Route, Routes } from "react-router-dom";
import RequireAuth from "./auth/RequireAuth";
import Layout from "./components/Layout";
import CoursesPage from "./pages/CoursesPage";
import LoginPage from "./pages/LoginPage";
import MyGradesPage from "./pages/MyGradesPage";
import SchedulePage from "./pages/SchedulePage";
import UploadGradesPage from "./pages/UploadGradesPage";
import AnalyticsPage from "./pages/AnalyticsPage";

// Only /login can be opened without logging in.
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route path="/courses" element={<CoursesPage />} />
        <Route path="/schedule" element={<SchedulePage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route
          path="/grades"
          element={
            <RequireAuth role="student">
              <MyGradesPage />
            </RequireAuth>
          }
        />
        <Route
          path="/upload-grades"
          element={
            <RequireAuth role="faculty">
              <UploadGradesPage />
            </RequireAuth>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/courses" replace />} />
    </Routes>
  );
}
