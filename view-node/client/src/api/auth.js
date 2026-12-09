// AUTH API (handled by the Auth node)
//
// POST /api/auth/login    body { id_number, password }
//   -> { token, user }
// GET  /api/auth/me       (token in header)  -> user
// POST /api/auth/logout   (token in header)  -> { ok: true }
//
// user = { id_number: "12412345", first_name, middle_name | null, last_name, suffix | null,
//          role: "student" | "faculty" }
import { api, MOCK } from "./client";
import { mock } from "./mock";

export const login = (id_number, password) =>
  MOCK ? mock.login(id_number, password) : api("POST", "/auth/login", { id_number, password });

export const getMe = (token) => (MOCK ? mock.me(token) : api("GET", "/auth/me"));

export const logout = () => (MOCK ? mock.logout() : api("POST", "/auth/logout"));
