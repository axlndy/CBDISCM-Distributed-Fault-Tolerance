import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { MOCK } from "../api/client";
import { useToast } from "../components/ToastContext";
import logoWhite from "../assets/logo-white.png"; // white version for the green top bar
import logoGreen from "../assets/logo-green.png"; // green version for the white login box

export default function LoginPage() {
  const { user, login } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [idNumber, setIdNumber] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/courses" replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!idNumber.trim() || !password.trim()) {
      notify({ type: "error", text: "Please enter both your ID number and password." });
      return;
    }
    setBusy(true);
    try {
      await login(idNumber.trim(), password);
      notify({ type: "success", text: "Logged in successfully." });
      navigate(location.state?.from || "/courses", { replace: true });
    } catch (err) {
      let msg = "Unable to log in. Please try again.";
      if (err.serviceDown || err.status === 503) {
        msg = "Login is temporarily unavailable. The Auth service may be down. Please try again later.";
      } else if (err.status === 401) {
        msg = "Incorrect ID number or password. Please check your credentials and try again.";
      } else if (err.status === 400) {
        msg = "Please enter a valid ID number and password.";
      } else if (err.status >= 500) {
        msg = "Something went wrong on our server. Please try again later.";
      } else if (!err.status) {
        msg = "Unable to connect to the server. Please check your connection and try again.";
      }
      notify({ type: "error", text: msg });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <header className="topbar">
        <span className="wordmark">
          <img src={logoWhite} alt="EnrollEase" className="logo" />
        </span>
      </header>

      {/* Centers the login box in the space below the top bar */}
      <main className="login-wrap">
        <div className="login-card">
          <img src={logoGreen} alt="" className="login-logo" />
          <h1>Log in</h1>
          <p>Use your ID number and password.</p>

          <form onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="id">ID number</label>
              <input
                id="id"
                value={idNumber}
                onChange={(e) => setIdNumber(e.target.value)}
                autoComplete="username"
                inputMode="numeric"
                maxLength={8}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
              {MOCK && <span className="hint">Mock mode: 12412345 (student) or 20050117 (faculty), password "password".</span>}
            </div>
            <button className="btn btn-primary" disabled={busy}>
              {busy ? "Logging in…" : "Log in"}
            </button>
          </form>
        </div>
      </main>
    </>
  );
}
