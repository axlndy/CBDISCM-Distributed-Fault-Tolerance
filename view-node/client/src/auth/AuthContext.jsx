// Keeps track of who is logged in, for the whole app.
// Any page can call useAuth() to get { user, checking, login, logout }.
import { createContext, useContext, useEffect, useState } from "react";
import * as authApi from "../api/auth";
import { getToken, setToken } from "../api/client";

const AuthContext = createContext(null);
const TOKEN_KEY = "enrollease_token";
const USER_KEY = "enrollease_user";

function clearStoredAuth() {
  setToken(null);
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

function readInitialAuth() {
  const existingToken = getToken();
  const savedToken = existingToken || localStorage.getItem(TOKEN_KEY);

  if (!savedToken) {
    return { token: null, user: null };
  }

  // Re-hydrate api/client.js synchronously in case it only keeps tokens in memory
  if (!existingToken) {
    setToken(savedToken);
  }

  try {
    const rawUser = localStorage.getItem(USER_KEY);
    if (rawUser) {
      return { token: savedToken, user: JSON.parse(rawUser) };
    }
  } catch {
    localStorage.removeItem(USER_KEY);
  }

  return { token: savedToken, user: null };
}

export function AuthProvider({ children }) {
  const [initial] = useState(readInitialAuth);
  const [user, setUser] = useState(initial.user);
  const [checking, setChecking] = useState(() => Boolean(initial.token && !initial.user));

  // On page load: verify a saved token in the background.
  // Only log out on HTTP 401 (expired/revoked) — keep the session alive if auth-service is down (503).
  useEffect(() => {
    const token = getToken() || localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setChecking(false);
      return;
    }

    setToken(token);

    authApi
      .getMe(token)
      .then((data) => {
        const nextUser = data?.user ?? data;
        if (nextUser && nextUser.id_number) {
          localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
          setUser(nextUser);
        }
      })
      .catch((err) => {
        if (err?.status === 401) {
          clearStoredAuth();
          setUser(null);
        }
      })
      .finally(() => setChecking(false));
  }, []);

  async function login(idNumber, password) {
    const { token, user: loggedInUser } = await authApi.login(idNumber, password);
    setToken(token);
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(loggedInUser));
    setUser(loggedInUser);
    return loggedInUser;
  }

  async function logout() {
    try {
      await authApi.logout();
    } catch {
      // Even if the Auth node is down, log out on this browser
    }
    clearStoredAuth();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, checking, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
