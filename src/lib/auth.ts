export type AuthRole = "worker" | "employer" | "admin";
export type AuthUser = { id: number; full_name: string; email: string; phone: string; role: AuthRole; is_verified: boolean };
import { apiRequest } from "./http";

export const authApi = {
  register: (body: Record<string, unknown>) => apiRequest<AuthUser>("/api/auth/register", { method: "POST", body: JSON.stringify(body) }),
  login: (email: string, password: string) => apiRequest<{ user: AuthUser }>("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  me: () => apiRequest<AuthUser>("/api/auth/me"),
  refresh: () => apiRequest<{ user: AuthUser }>("/api/auth/refresh", { method: "POST" }),
  logout: () => apiRequest<void>("/api/auth/logout", { method: "POST" }),
  getWorkerProfile: () => apiRequest<any>("/api/workers/me"),
  saveWorkerProfile: (body: Record<string, unknown>) => apiRequest<any>("/api/workers/me", { method: "PUT", body: JSON.stringify(body) }),
  getEmployerProfile: () => apiRequest<any>("/api/employers/me"),
  saveEmployerProfile: (body: Record<string, unknown>) => apiRequest<any>("/api/employers/me", { method:"PUT", body:JSON.stringify(body) }),
};
