// Shared fetch helper used by every api/*.js file.
// - Adds the login token (JWT) to every request.
// - Throws an error with .serviceDown = true when a node is unavailable (HTTP 503),
//   so pages can show the "unavailable" notice for that feature only.

// `npm run dev:mock` starts Vite in "mock" mode
export const MOCK = import.meta.env.MODE === "mock";

const TOKEN_KEY = "enrollment_token";

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage not available; user just has to log in again */
  }
}

export async function api(method, path, body) {
  const headers = { "Content-Type": "application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    const err = new Error("Can't reach the server. Check that the View node is running.");
    err.serviceDown = true;
    throw err;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    let message = data.error || `Request failed (${res.status})`;

    if (res.status === 500) {
      message = "Something went wrong on the server. Please try again.";
    }

    const err = new Error(message);
    err.status = res.status;
    err.serviceDown = res.status === 503 || data.serviceDown === true;
    throw err;
  }
  return data;
}

// Kept for older code that used apiGet
export const apiGet = (path) => api("GET", path);
