// Top bar + page area for every page after login.
// The links change depending on who is logged in (student or faculty).
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { formatName } from "../utils/names";
import logoWhite from "../assets/logo-white.png"; // white version for the green top bar
import NodeStatusBar from "./NodeStatusBar";

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  return (
    <>
      <header className="topbar">
        <NavLink to="/courses" className="wordmark" aria-label="EnrollEase home">
          <img src={logoWhite} alt="EnrollEase" className="logo" />
        </NavLink>
        <nav>
          <NavLink to="/courses">Courses</NavLink>
          <NavLink to="/schedule">My schedule</NavLink>
          <NavLink to="/analytics">Analytics</NavLink>
          {user.role === "student" && <NavLink to="/grades">My grades</NavLink>}
          {user.role === "faculty" && <NavLink to="/upload-grades">Upload grades</NavLink>}
        </nav>
        <div className="user">
          <span>
            <strong>{formatName(user)}</strong> ({user.id_number})
          </span>
          <button className="btn-link" onClick={handleLogout}>
            Log out
          </button>
        </div>
      </header>
      <NodeStatusBar/>
      <main className="page">
        <Outlet />
      </main>
    </>
  );
}
