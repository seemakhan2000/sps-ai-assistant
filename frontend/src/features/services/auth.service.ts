import { apiFetch } from "../../lib/api";

export type UserStatus = "pending" | "approved" | "rejected" | "suspended";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  status: UserStatus;
  hasGeminiKey: boolean;
};

// Aap ke backend ka shape: { success, message, data: { user } }
interface AuthResponse {
  success: boolean;
  message?: string;
  data: { user: AuthUser };
}

// User ko kahan bhejna hai: sirf yahan decide hota hai
export function getNextRoute(user: AuthUser): string {
  if (user.status !== "approved") return "/pending-approval";
  if (!user.hasGeminiKey) return "/settings/api-key";
  return "/CallSessions";
}

export const authService = {
  async register(data: { name: string; email: string; password: string }) {
    const res = await apiFetch<AuthResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify(data),
    });
    return res.data.user;
  },

  async login(data: { email: string; password: string }) {
    const res = await apiFetch<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(data),
    });
    return res.data.user;
  },

  async me() {
    const res = await apiFetch<AuthResponse>("/auth/me");
    return res.data.user;
  },

  logout() {
    return apiFetch<{ success: boolean }>("/auth/logout", { method: "POST" });
  },

  saveApiKey(apiKey: string) {
    return apiFetch("/settings/api-key", {
      method: "PUT",
      body: JSON.stringify({ apiKey }),
    });
  },

  removeApiKey() {
    return apiFetch("/settings/api-key", { method: "DELETE" });
  },
};