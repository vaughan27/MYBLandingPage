// Everything goes through the FastAPI backend. In dev, Vite proxies /api to it
// (see vite.config.js); in production the web server should do the same.
export const API_BASE = "/api";
export const CONTENT_BASE = "/api/content";

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// FastAPI sends { detail: "text" } or, for validation, { detail: [{ loc, msg }] }.
function errorMessage(body, status) {
  const detail = body?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail.length) {
    return detail
      .map((d) => {
        const field = d.loc?.filter((p) => p !== "body").join(".");
        const msg = (d.msg || "").replace(/^Value error, /, "");
        return field ? `${field}: ${msg}` : msg;
      })
      .join(" ");
  }
  return `Request failed (${status}).`;
}

/**
 * fetch + JSON. Pass `json` to send a JSON body.
 * Throws ApiError on a non-2xx response. A 401 on anything except the
 * login/me checks means the staff session ended, so the admin UI is told.
 */
export async function fetchJSON(url, { json, headers, ...options } = {}) {
  const res = await fetch(url, {
    credentials: "include",
    ...options,
    headers: {
      ...(json !== undefined ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    body: json !== undefined ? JSON.stringify(json) : options.body,
  });

  if (res.status === 204) return null;

  let body = null;
  try {
    body = await res.json();
  } catch {
    /* non-JSON response */
  }

  if (!res.ok) {
    if (res.status === 401 && !url.endsWith("/auth/login") && !url.endsWith("/auth/me")) {
      window.dispatchEvent(new Event("myb:session-expired"));
    }
    throw new ApiError(res.status, errorMessage(body, res.status));
  }
  return body;
}
