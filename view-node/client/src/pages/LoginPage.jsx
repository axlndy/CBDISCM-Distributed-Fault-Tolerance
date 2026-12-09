import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { MOCK } from "../api/client";

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [idNumber, setIdNumber] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/courses" replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(idNumber.trim(), password);
      navigate(location.state?.from || "/courses", { replace: true });
    } catch (err) {
      setError(
        err.serviceDown ? "Login is unavailable right now (the Auth node is down). Try again in a moment." : err.message
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <header className="topbar">
        <span className="wordmark">Online Enrollment</span>
      </header>

      {/* Centers the login box in the space below the top bar */}
      <main className="login-wrap">
        <div className="login-card">
          <h1>Log in</h1>
          <p>Use your ID number and password.</p>

          {error && (
            <div className="notice notice-error" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="id">ID number</label>
              <input id="id" value={idNumber} onChange={(e) => setIdNumber(e.target.value)} autoComplete="username" inputMode="numeric" maxLength={8} required />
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
              {MOCK && <span className="hint">Mock mode: 12012345 (student) or 10000001 (faculty), password "password".</span>}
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
