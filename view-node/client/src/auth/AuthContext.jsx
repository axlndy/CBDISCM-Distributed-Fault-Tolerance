// Keeps track of who is logged in, for the whole app.
// Any page can call useAuth() to get { user, login, logout }.
import { createContext, useContext, useEffect, useState } from "react";
import * as authApi from "../api/auth";
import { getToken, setToken } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true); // true while restoring a saved login

  // On page load: if a token was saved, ask the Auth node who it belongs to
  useEffect(() => {
    const token = getToken();
    if (!token) {
      setChecking(false);
      return;
    }
    authApi
      .getMe(token)
      .then(setUser)
      .catch(() => setToken(null))
      .finally(() => setChecking(false));
  }, []);

  async function login(idNumber, password) {
    const { token, user } = await authApi.login(idNumber, password);
    setToken(token);
    setUser(user);
    return user;
  }

  async function logout() {
    try {
      await authApi.logout();
    } catch {
      // Even if the Auth node is down, log out on this browser
    }
    setToken(null);
    setUser(null);
  }

  return <AuthContext.Provider value={{ user, checking, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
