import type { LucideIcon } from "lucide-react";

export type StatTone = "blue" | "amber" | "emerald" | "red" | "violet";

const TONES: Record<StatTone, { card: string; icon: string; value: string }> = {
  blue: { card: "bg-blue-50 border-blue-100", icon: "bg-blue-100 text-blue-700", value: "text-blue-900" },
  amber: { card: "bg-amber-50 border-amber-100", icon: "bg-amber-100 text-amber-700", value: "text-amber-700" },
  emerald: { card: "bg-emerald-50 border-emerald-100", icon: "bg-emerald-100 text-emerald-700", value: "text-emerald-700" },
  red: { card: "bg-red-50 border-red-100", icon: "bg-red-100 text-red-600", value: "text-red-600" },
  violet: { card: "bg-violet-50 border-violet-100", icon: "bg-violet-100 text-violet-700", value: "text-violet-700" }
};

type StatCardProps = {
  label: string;
  value: number;
  icon: LucideIcon;
  tone: StatTone;
  loading?: boolean;
};

export default function StatCard({ label, value, icon: Icon, tone, loading }: StatCardProps) {
  const t = TONES[tone];

  return (
    <div className={`rounded-xl border p-4 ${t.card}`}>
      <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${t.icon}`}>
        <Icon size={18} aria-hidden />
      </span>
      <p className="mt-3 text-xs font-medium text-slate-600">{label}</p>
      <p className={`mt-0.5 text-2xl font-bold tabular-nums ${t.value}`}>
        {loading ? <span className="inline-block h-7 w-10 animate-pulse rounded bg-slate-200/80" /> : value}
      </p>
    </div>
  );
}