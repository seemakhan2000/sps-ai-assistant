import { Loader2, Trash2 } from "lucide-react";

import StatusBadge from "./StatusBadge";
import type { AdminUser, UserStatus } from "../types";

type UsersTableProps = {
  users: AdminUser[];
  busyId: string | null;
  emptyText: string;
  loading?: boolean;
  onChangeStatus: (id: string, status: UserStatus) => void;
  onDelete: (user: AdminUser) => void;
};

const btnBase =
  "inline-flex h-8 items-center justify-center gap-1 rounded-md px-3 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-50";

const ACTION_STYLES = {
  approve: `${btnBase} bg-emerald-600 text-white hover:bg-emerald-700`,
  reject: `${btnBase} bg-red-500 text-white hover:bg-red-600`,
  suspend: `${btnBase} border border-violet-300 bg-white text-violet-700 hover:bg-violet-50`,
  delete:
    "inline-flex h-8 w-8 items-center justify-center rounded-md border border-red-200 bg-white text-red-500 transition-colors hover:bg-red-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 disabled:cursor-not-allowed disabled:opacity-50",
};

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export default function UsersTable({
  users,
  busyId,
  emptyText,
  loading,
  onChangeStatus,
  onDelete,
}: UsersTableProps) {
  if (loading) {
    return (
      <div className="space-y-3 p-5" aria-hidden>
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100" />
        ))}
      </div>
    );
  }

  if (users.length === 0) {
    return <p className="px-5 py-12 text-center text-sm text-slate-500">{emptyText}</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
            <th scope="col" className="px-5 py-3">Name</th>
            <th scope="col" className="px-5 py-3">Email</th>
            <th scope="col" className="px-5 py-3">Registered</th>
            <th scope="col" className="px-5 py-3">Status</th>
            <th scope="col" className="px-5 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {users.map((user) => {
            const busy = busyId === user._id;

            return (
              <tr key={user._id} className="transition-colors hover:bg-slate-50/70">
                <td className="px-5 py-3.5 font-medium text-slate-900">{user.name}</td>
                <td className="px-5 py-3.5 text-slate-600">{user.email}</td>
                <td className="px-5 py-3.5 text-slate-600">{formatDate(user.createdAt)}</td>
                <td className="px-5 py-3.5">
                  <StatusBadge status={user.status} />
                </td>
                <td className="px-5 py-3.5">
                  <div className="flex items-center justify-end gap-2">
                    {busy && <Loader2 size={16} aria-label="Updating" className="animate-spin text-slate-400" />}

                    {(user.status === "pending" || user.status === "rejected") && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onChangeStatus(user._id, "approved")}
                        className={ACTION_STYLES.approve}
                      >
                        Approve
                      </button>
                    )}

                    {user.status === "pending" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onChangeStatus(user._id, "rejected")}
                        className={ACTION_STYLES.reject}
                      >
                        Reject
                      </button>
                    )}

                    {user.status === "approved" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onChangeStatus(user._id, "suspended")}
                        className={ACTION_STYLES.suspend}
                      >
                        Suspend
                      </button>
                    )}

                    {user.status === "suspended" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onChangeStatus(user._id, "approved")}
                        className={ACTION_STYLES.approve}
                      >
                        Reactivate
                      </button>
                    )}

                    {/* Delete: har user ke liye (status chahe jo ho) */}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onDelete(user)}
                      aria-label={`Delete ${user.name}`}
                      title="Delete user"
                      className={ACTION_STYLES.delete}
                    >
                      <Trash2 size={15} aria-hidden />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}