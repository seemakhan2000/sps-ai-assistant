"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Clock,
  KeyRound,
  LogOut,
  RefreshCw,
  Rocket,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useAccessGuard } from "../../features/authentication/useAccessGuard";
import { authService } from "../../features/services/auth.service";

const STEPS = [
  { label: "Register", icon: Check },
  { label: "Admin Approval", icon: ShieldCheck },
  { label: "Add Gemini Key", icon: KeyRound },
  { label: "Start Using", icon: Rocket },
];

export default function PendingPage() {
  const router = useRouter();
  const { user, ready, refresh } = useAccessGuard("pending", 5000);
  const [checking, setChecking] = useState(false);

  async function signOut() {
    try {
      await authService.logout();
    } finally {
      router.replace("/login");
    }
  }

  async function checkNow() {
    if (checking) return;
    setChecking(true);
    try {
      await refresh();
    } finally {
      setTimeout(() => setChecking(false), 600);
    }
  }

  if (!ready || !user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#101D32]">
        <span className="h-9 w-9 animate-spin rounded-full border-4 border-white/20 border-t-white" />
      </main>
    );
  }

  const rejected = user.status === "rejected";
  const suspended = user.status === "suspended";
  const blocked = rejected || suspended;

  const title = rejected
    ? "Registration Rejected"
    : suspended
    ? "Account Suspended"
    : "Account Pending Approval";

  const description = blocked
    ? "Your account cannot access SPS AI Assistant right now. Please contact your administrator for more information."
    : "Your registration was successful. Your account is currently waiting for Admin approval. You will be able to access SPS AI Assistant once your account has been approved.";

  return (
    <main className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-[#101D32] p-4 sm:p-6">
      {/* Background glow */}
      <div className="pointer-events-none absolute -right-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-blue-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -left-40 h-[28rem] w-[28rem] rounded-full bg-indigo-500/10 blur-3xl" />

      <div className="relative z-10 w-full max-w-2xl">
        {/* Brand */}
        <div className="mb-6 flex items-center justify-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-base font-extrabold text-[#101D32]">
            SPS
          </div>
          <div className="text-left">
            <h2 className="text-base font-bold leading-tight text-white">
              SPS AI Assistant
            </h2>
            <p className="text-xs text-slate-400">
              Intelligent Conversation Assistance
            </p>
          </div>
        </div>

        {/* Card */}
        <div className="overflow-hidden rounded-3xl bg-white shadow-[0_30px_100px_rgba(0,0,0,0.45)]">
          {/* Progress tracker */}
          <div className="border-b border-slate-100 bg-slate-50/70 px-6 py-5 sm:px-10">
            <ol className="flex items-start justify-between">
              {STEPS.map((step, index) => {
                const done = index === 0;
                const current = index === 1;
                const failed = current && blocked;
                const Icon = failed ? XCircle : step.icon;

                return (
                  <li
                    key={step.label}
                    className="relative flex flex-1 flex-col items-center text-center"
                  >
                    {index > 0 && (
                      <span
                        aria-hidden
                        className={`absolute right-1/2 top-4 h-0.5 w-full ${
                          index === 1
                            ? failed
                              ? "bg-red-300"
                              : "bg-[#13296B]"
                            : "bg-slate-200"
                        }`}
                      />
                    )}

                    <span
                      className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ring-4 ring-slate-50 ${
                        done
                          ? "bg-emerald-500 text-white"
                          : failed
                          ? "bg-red-500 text-white"
                          : current
                          ? "bg-[#13296B] text-white"
                          : "bg-slate-200 text-slate-400"
                      }`}
                    >
                      <Icon size={15} />
                    </span>

                    <span
                      className={`mt-2 text-[11px] font-semibold leading-tight sm:text-xs ${
                        done || current ? "text-[#101D32]" : "text-slate-400"
                      }`}
                    >
                      {step.label}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* Main content */}
          <div className="px-6 py-10 text-center sm:px-12">
            <div className="relative mx-auto mb-7 flex h-24 w-24 items-center justify-center">
              {!blocked && (
                <span className="absolute inset-0 animate-ping rounded-full bg-[#13296B]/10" />
              )}
              <span
                className={`relative flex h-24 w-24 items-center justify-center rounded-full ring-8 ${
                  blocked
                    ? "bg-red-50 text-red-500 ring-red-50/60"
                    : "bg-[#13296B]/5 text-[#13296B] ring-[#13296B]/5"
                }`}
              >
                {blocked ? <XCircle size={44} /> : <Clock size={44} />}
              </span>
            </div>

            <span
              className={`mb-4 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${
                blocked
                  ? "bg-red-50 text-red-700"
                  : "bg-amber-50 text-amber-700"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  blocked ? "bg-red-500" : "animate-pulse bg-amber-500"
                }`}
              />
              {rejected ? "Rejected" : suspended ? "Suspended" : "Awaiting review"}
            </span>

            <h1 className="text-2xl font-bold tracking-tight text-[#101D32] sm:text-3xl">
              {title}
            </h1>

            <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-slate-500">
              {description}
            </p>

            {/* Account info */}
            <div className="mx-auto mt-7 max-w-sm rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4 text-left">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Registered account
              </p>
              <p className="mt-1 truncate text-sm font-semibold text-[#101D32]">
                {user.name}
              </p>
              <p className="truncate text-sm text-slate-500">{user.email}</p>
            </div>

            {/* Actions */}
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              {!blocked && (
                <button
                  type="button"
                  onClick={checkNow}
                  disabled={checking}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#13296B] px-6 text-sm font-semibold text-white shadow-lg shadow-[#13296B]/20 transition hover:bg-[#0E1F54] focus:outline-none focus:ring-4 focus:ring-blue-500/20 disabled:opacity-70 sm:w-auto"
                >
                  <RefreshCw
                    size={16}
                    className={checking ? "animate-spin" : ""}
                  />
                  {checking ? "Checking..." : "Check Status"}
                </button>
              )}

              <button
                type="button"
                onClick={signOut}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 text-sm font-semibold text-[#101D32] transition hover:border-slate-400 hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-slate-200 sm:w-auto"
              >
                <LogOut size={16} />
                Sign Out
              </button>
            </div>

            {!blocked && (
              <p className="mt-5 text-xs text-slate-400">
                This page checks your status automatically. You will be
                redirected as soon as you are approved.
              </p>
            )}
          </div>

          {/* What happens next */}
          {!blocked && (
            <div className="border-t border-slate-100 bg-slate-50/70 px-6 py-6 sm:px-12">
              <h3 className="text-sm font-bold text-[#101D32]">
                What happens next
              </h3>

              <ul className="mt-4 space-y-3 text-sm text-slate-600">
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#13296B] text-[11px] font-bold text-white">
                    1
                  </span>
                  An administrator reviews your registration.
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#13296B] text-[11px] font-bold text-white">
                    2
                  </span>
                  Once approved, you add your own Gemini API key.
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#13296B] text-[11px] font-bold text-white">
                    3
                  </span>
                  Start live AI-assisted sessions right away.
                </li>
              </ul>
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-center gap-2 border-t border-slate-100 px-6 py-4 text-xs text-slate-400">
            <ShieldCheck size={15} className="text-emerald-600" />
            Secure account verification
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-slate-500">
          © 2026 Software Productivity Strategists. All rights reserved.
        </p>
      </div>
    </main>
  );
}