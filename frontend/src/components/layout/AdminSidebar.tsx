import { LayoutDashboard, LogOut, ShieldCheck, UserCheck, Users, type LucideIcon } from "lucide-react";

export type AdminView = "dashboard" | "users" | "pending";

const ITEMS: { id: AdminView; label: string; icon: LucideIcon }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "users", label: "Users", icon: Users },
  { id: "pending", label: "Pending Requests", icon: UserCheck }
];

type AdminSidebarProps = {
  view: AdminView;
  pendingCount: number;
  onChange: (view: AdminView) => void;
  onLogout: () => void;
};

const focus =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400";

export default function AdminSidebar({ view, pendingCount, onChange, onLogout }: AdminSidebarProps) {
  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col bg-[#0E1F54] text-white lg:sticky lg:top-0 lg:flex lg:h-screen">
        <div className="flex items-center gap-3 border-b border-white/10 px-6 py-6">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 ring-1 ring-white/20">
            <ShieldCheck size={20} aria-hidden />
          </span>
          <div>
            <p className="text-base font-bold leading-tight">SPS</p>
            <p className="text-xs text-blue-200">Admin Panel</p>
          </div>
        </div>

        <nav aria-label="Admin" className="flex-1 space-y-1 px-3 py-5">
          {ITEMS.map(({ id, label, icon: Icon }) => {
            const active = view === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChange(id)}
                aria-current={active ? "page" : undefined}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${focus} ${
                  active ? "bg-blue-500/25 text-white" : "text-blue-100 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon size={18} aria-hidden />
                <span className="flex-1 text-left">{label}</span>
                {id === "pending" && pendingCount > 0 && (
                  <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-[#0E1F54]">
                    {pendingCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-3">
          <button
            type="button"
            onClick={onLogout}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-blue-100 transition-colors hover:bg-white/10 hover:text-white ${focus}`}
          >
            <LogOut size={18} aria-hidden />
            Logout
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <div className="bg-[#0E1F54] text-white lg:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck size={20} aria-hidden />
            <span className="text-sm font-bold">SPS Admin Panel</span>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-blue-100 hover:bg-white/10 ${focus}`}
          >
            <LogOut size={16} aria-hidden />
            Logout
          </button>
        </div>
        <nav aria-label="Admin" className="flex gap-1 overflow-x-auto px-3 pb-3">
          {ITEMS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              aria-current={view === id ? "page" : undefined}
              className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium ${focus} ${
                view === id ? "bg-blue-500/25 text-white" : "text-blue-100 hover:bg-white/10"
              }`}
            >
              {label}
              {id === "pending" && pendingCount > 0 ? ` (${pendingCount})` : ""}
            </button>
          ))}
        </nav>
      </div>
    </>
  );
}