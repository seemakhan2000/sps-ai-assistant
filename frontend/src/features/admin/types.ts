export type UserStatus = "pending" | "approved" | "rejected" | "suspended";

export type AdminUser = {
  _id: string;
  name: string;
  email: string;
  status: UserStatus;
  createdAt: string;
};

export type AdminStats = {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  suspended: number;
};