const API_BASE_URL = import.meta.env.VITE_API_URL ?? "";
let refreshInFlight: Promise<boolean> | null = null;

async function send(path: string, init: RequestInit) {
  return fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...init.headers },
  });
}

async function refreshSession() {
  if (!refreshInFlight) {
    refreshInFlight = send("/api/auth/refresh", { method: "POST" })
      .then((response) => response.ok)
      .catch(() => false)
      .finally(() => { refreshInFlight = null; });
  }
  return refreshInFlight;
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await send(path, init);
    const isAuthEndpoint = path.startsWith("/api/auth/");
    if (response.status === 401 && !isAuthEndpoint && await refreshSession()) {
      response = await send(path, init);
    }
  } catch {
    throw new Error("Could not reach ShramSaathi. Check that the API server is running.");
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    if (typeof body.detail === "string") throw new Error(body.detail);
    if (Array.isArray(body.detail)) {
      const messages = body.detail.map((item: { msg?: string }) => item.msg).filter(Boolean);
      if (messages.length) throw new Error(messages.join(" "));
    }
    throw new Error(`Request failed (${response.status}). Please try again or check the API server.`);
  }
  return response.status === 204 ? undefined as T : response.json();
}
