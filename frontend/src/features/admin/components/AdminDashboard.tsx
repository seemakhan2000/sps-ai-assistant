"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import {
  AlertCircle,
  CheckCircle2,
  Clock,
  PauseCircle,
  RefreshCw,
  Trash2,
  User,
  Users,
  XCircle,
} from "lucide-react";

import AdminSidebar, {
  type AdminView,
} from "../../../components/layout/AdminSidebar";

import StatCard from "./StatCard";
import UsersTable from "./UsersTable";

import {
  adminApi,
  UnauthorizedError,
} from "../adminApi";

import type {
  AdminStats,
  AdminUser,
  UserStatus,
} from "../types";

const EMPTY_STATS: AdminStats = {
  total: 0,
  pending: 0,
  approved: 0,
  rejected: 0,
  suspended: 0,
};

type Filter = "all" | UserStatus;

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "pending", label: "Pending" },
  { id: "approved", label: "Approved" },
  { id: "rejected", label: "Rejected" },
  { id: "suspended", label: "Suspended" },
];

const TITLES: Record<AdminView, string> = {
  dashboard: "Admin Dashboard",
  users: "Users",
  pending: "Pending Requests",
};

export default function AdminDashboard() {
  const router = useRouter();

  const [view, setView] = useState<AdminView>("dashboard");
  const [filter, setFilter] = useState<Filter>("all");

  const [stats, setStats] = useState<AdminStats>(EMPTY_STATS);
  const [users, setUsers] = useState<AdminUser[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [deleting, setDeleting] = useState<AdminUser | null>(null);

  // Admin logout using HttpOnly cookie
  const logout = useCallback(async () => {
    if (loggingOut) return;

    setLoggingOut(true);

    try {
      await adminApi.logout();
    } catch (error) {
      console.error("Admin logout failed:", error);
    } finally {
      router.replace("/");
    }
  }, [router, loggingOut]);

  // Load dashboard statistics and users
  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [nextStats, nextUsers] = await Promise.all([
        adminApi.getStats<AdminStats>(),
        adminApi.getUsers<AdminUser[]>(),
      ]);

      setStats(nextStats);
      setUsers(nextUsers);
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        router.replace("/");
        return;
      }

      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while loading dashboard."
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  // Update user status
  async function changeStatus(id: string, status: UserStatus) {
    setBusyId(id);
    setError("");

    try {
      await adminApi.updateUserStatus(id, status);
      await load();
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        router.replace("/");
        return;
      }

      setError(
        err instanceof Error ? err.message : "Could not update the user."
      );
    } finally {
      setBusyId(null);
    }
  }

  // Delete user (after confirmation)
  async function confirmDelete() {
    if (!deleting) return;

    setBusyId(deleting._id);
    setError("");

    try {
      await adminApi.deleteUser(deleting._id);
      setDeleting(null);
      await load();
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        router.replace("/");
        return;
      }

      setError(
        err instanceof Error ? err.message : "Could not delete the user."
      );
      setDeleting(null);
    } finally {
      setBusyId(null);
    }
  }

  // Pending users
  const pendingUsers = useMemo(
    () => users.filter((user) => user.status === "pending"),
    [users]
  );

  // Filter users
  const filteredUsers = useMemo(
    () =>
      filter === "all"
        ? users
        : users.filter((user) => user.status === filter),
    [users, filter]
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 lg:flex">
      <AdminSidebar
        view={view}
        pendingCount={stats.pending}
        onChange={setView}
        onLogout={logout}
      />

      <div className="min-w-0 flex-1">
        {/* Top bar */}
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4 sm:px-8">
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {TITLES[view]}
          </h1>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={load}
              disabled={loading}
              aria-label="Refresh data"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#13296B] disabled:opacity-50"
            >
              <RefreshCw
                size={18}
                aria-hidden
                className={loading ? "animate-spin" : ""}
              />
            </button>

            <span className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#13296B] text-white">
                <User size={16} aria-hidden />
              </span>
              Admin
            </span>
          </div>
        </header>

        {/* Main content */}
        <main className="space-y-6 px-5 py-6 sm:px-8">
          {/* Error message */}
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              <AlertCircle
                size={18}
                aria-hidden
                className="mt-0.5 shrink-0"
              />
              <span>{error}</span>
            </div>
          )}

          {/* Dashboard statistics */}
          {view === "dashboard" && (
            <section
              aria-label="Statistics"
              className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5"
            >
              <StatCard
                label="Total Users"
                value={stats.total}
                icon={Users}
                tone="blue"
                loading={loading}
              />

              <StatCard
                label="Pending"
                value={stats.pending}
                icon={Clock}
                tone="amber"
                loading={loading}
              />

              <StatCard
                label="Approved"
                value={stats.approved}
                icon={CheckCircle2}
                tone="emerald"
                loading={loading}
              />

              <StatCard
                label="Rejected"
                value={stats.rejected}
                icon={XCircle}
                tone="red"
                loading={loading}
              />

              <StatCard
                label="Suspended"
                value={stats.suspended}
                icon={PauseCircle}
                tone="violet"
                loading={loading}
              />
            </section>
          )}

          {/* Users section */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {view === "users" ? "All Users" : "Pending User Requests"}
              </h2>

              {/* User filters */}
              {view === "users" && (
                <div
                  role="tablist"
                  aria-label="Filter by status"
                  className="flex flex-wrap gap-1.5"
                >
                  {FILTERS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={filter === item.id}
                      onClick={() => setFilter(item.id)}
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 ${
                        filter === item.id
                          ? "bg-[#13296B] text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <UsersTable
              users={view === "users" ? filteredUsers : pendingUsers}
              busyId={busyId}
              loading={loading}
              onChangeStatus={changeStatus}
              onDelete={(user) => setDeleting(user)}
              emptyText={
                view === "users"
                  ? "No users match this filter."
                  : "No pending requests right now."
              }
            />
          </section>
        </main>
      </div>

      {/* Delete confirmation popup */}
      {deleting && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-red-50 text-red-600">
              <Trash2 size={22} />
            </div>

            <h3 className="text-lg font-bold text-slate-900">Delete user?</h3>

            <p className="mt-2 text-sm text-slate-600">
              <span className="font-semibold">{deleting.name}</span> (
              {deleting.email}) permanently delete ho jayega. Ye wapas nahi
              aayega.
            </p>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleting(null)}
                disabled={busyId === deleting._id}
                className="h-10 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={confirmDelete}
                disabled={busyId === deleting._id}
                className="h-10 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {busyId === deleting._id ? "Deleting..." : "Yes, delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}