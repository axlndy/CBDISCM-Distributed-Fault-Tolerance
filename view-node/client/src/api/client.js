// Small fetch wrapper used by every page.
// Throws an error with .serviceDown = true when a node is unavailable (HTTP 503),
// so pages can show a friendly "this feature is down" message.
export async function apiGet(path) {
  let res;
  try {
    res = await fetch(`/api${path}`);
  } catch {
    // The View node itself (gateway) is unreachable
    const err = new Error("Cannot reach the server.");
    err.serviceDown = true;
    throw err;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.serviceDown = res.status === 503 || data.serviceDown === true;
    throw err;
  }
  return data;
}
