/* Thin fetch helper sending HttpOnly session cookies automatically */
export async function apiRequest(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  let body = options.body;
  if (body && !(body instanceof FormData) && typeof body === "object") {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(body);
  }
  const resp = await fetch(path, {
    ...options,
    headers,
    body,
    credentials: "include",
  });
  let data = null;
  const contentType = resp.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    data = await resp.json();
  }
  if (!resp.ok) {
    const detail = data && (data.detail || data.message);
    const errText = Array.isArray(detail)
      ? detail.map((d) => d.msg || String(d)).join(" ")
      : detail || `Request failed (${resp.status})`;
    const err = new Error(errText);
    err.status = resp.status;
    err.data = data;
    throw err;
  }
  return data;
}
