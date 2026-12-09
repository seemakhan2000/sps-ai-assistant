
const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:5000/api"
).replace(/\/+$/, "");

export class UnauthorizedError extends Error {
  constructor(message = "Admin session expired. Please login again.") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

async function adminRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(
    `${API_URL}/admin${endpoint}`,
    {
      ...options,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
    }
  );

  const data = await response.json().catch(() => null);

  if (response.status === 401 || response.status === 403) {
    throw new UnauthorizedError(
      data?.message || "Admin authentication required."
    );
  }

  if (!response.ok || !data?.success) {
    throw new Error(data?.message || "Something went wrong.");
  }

  return data as T;
}

export const adminApi = {
  async login(username: string, password: string): Promise<void> {
    await adminRequest("/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
  },

  async checkSession(): Promise<void> {
    await adminRequest("/me");
  },

  async logout(): Promise<void> {
    await adminRequest("/logout", {
      method: "POST",
    });
  },

  async getStats<T = Record<string, unknown>>(): Promise<T> {
    const result = await adminRequest<{ stats: T }>("/stats");
    return result.stats;
  },

  async getUsers<T = unknown[]>(): Promise<T> {
    const result = await adminRequest<{ users: T }>("/users");
    return result.users;
  },

  async updateUserStatus(
    userId: string,
    status: string
  ): Promise<void> {
    await adminRequest(`/users/${userId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },

  async deleteUser(userId: string): Promise<void> {
    await adminRequest(`/users/${userId}`, {
      method: "DELETE",
    });
  },
};
