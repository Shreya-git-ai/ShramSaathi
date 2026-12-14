export type AuthRole = "worker" | "employer" | "admin";
export type AuthUser = { id: number; full_name: string; email: string; phone: string; role: AuthRole; is_verified: boolean };
const base = import.meta.env.VITE_API_URL ?? "";

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${base}${path}`, { ...init, credentials: "include", headers: { "Content-Type": "application/json", ...init.headers } });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const detail = body.detail;
    throw new Error(typeof detail === "string" ? detail : "Please check your details and try again.");
  }
  return response.status === 204 ? undefined as T : response.json();
}

export const authApi = {
  register: (body: Record<string, unknown>) => request<AuthUser>("/api/auth/register", { method: "POST", body: JSON.stringify(body) }),
  login: (email: string, password: string) => request<{ user: AuthUser }>("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  me: () => request<AuthUser>("/api/auth/me"),
  refresh: () => request<{ user: AuthUser }>("/api/auth/refresh", { method: "POST" }),
  logout: () => request<void>("/api/auth/logout", { method: "POST" }),
  getWorkerProfile: () => request<any>("/api/workers/me"),
  saveWorkerProfile: (body: Record<string, unknown>) => request<any>("/api/workers/me", { method: "PUT", body: JSON.stringify(body) }),
  getEmployerProfile: () => request<any>("/api/employers/me"),
  saveEmployerProfile: (body: Record<string, unknown>) => request<any>("/api/employers/me", { method:"PUT", body:JSON.stringify(body) }),
};
