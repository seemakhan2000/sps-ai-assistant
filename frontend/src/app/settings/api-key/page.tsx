"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  PhoneCall,
  Rocket,
  Settings,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useAccessGuard } from "../../../features/authentication/useAccessGuard";
import { authService } from "../../../features/services/auth.service";

const STEPS = [
  { label: "Register", icon: Check },
  { label: "Admin Approval", icon: ShieldCheck },
  { label: "Add Gemini Key", icon: KeyRound },
  { label: "Start Using", icon: Rocket },
];

const GUIDE = [
  "Open Google AI Studio and sign in with your Google account.",
  "Click “Create API key” and copy the generated key.",
  "Paste the key below and click Save API Key.",
];

export default function ApiKeyPage() {
  const router = useRouter();
  const { user, ready, refresh } = useAccessGuard("apikey");

  const [apiKey, setApiKey] = useState("");
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      await authService.saveApiKey(apiKey.trim());
      setApiKey("");
      setSuccess("API key verified and saved. Redirecting to your sessions...");
      setTimeout(() => router.replace("/CallSessions"), 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save API key.");
      setSaving(false);
    }
  }

  async function handleRemove() {
    if (removing) return;

    setRemoving(true);
    setError("");
    setSuccess("");

    try {
      await authService.removeApiKey();
      setConfirmRemove(false);
      setSuccess("Your API key has been removed.");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove API key.");
    } finally {
      setRemoving(false);
    }
  }

  async function signOut() {
    try {
      await authService.logout();
    } finally {
      router.replace("/login");
    }
  }

  if (!ready || !user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#101D32]">
        <span className="h-9 w-9 animate-spin rounded-full border-4 border-white/20 border-t-white" />
      </main>
    );
  }

  const initials = user.name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return (
    <div className="flex min-h-screen bg-[#F4F6FA]">
      {/* SIDEBAR */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between bg-[#101D32] p-5 text-white lg:flex">
        <div>
          <div className="flex items-center gap-3 px-1">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-sm font-extrabold text-[#101D32]">
              SPS
            </div>
            <div>
              <p className="text-sm font-bold leading-tight">SPS AI Assistant</p>
              <p className="text-[11px] text-slate-400">Workspace</p>
            </div>
          </div>

          <nav className="mt-8 space-y-1">
            <span
              title="Add your Gemini key to unlock sessions"
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                user.hasGeminiKey
                  ? "text-slate-300"
                  : "cursor-not-allowed text-slate-500"
              }`}
            >
              {user.hasGeminiKey ? (
                <Link
                  href="/CallSessions"
                  className="flex w-full items-center gap-3 hover:text-white"
                >
                  <PhoneCall size={18} />
                  Call Sessions
                </Link>
              ) : (
                <>
                  <Lock size={18} />
                  Call Sessions
                </>
              )}
            </span>

            <span className="flex items-center gap-3 rounded-lg bg-[#13296B] px-3 py-2.5 text-sm font-semibold text-white">
              <Settings size={18} />
              Settings
            </span>
          </nav>
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-3 rounded-xl bg-white/5 p-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-500/20 text-xs font-bold text-blue-100">
              {initials || "U"}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{user.name}</p>
              <p className="truncate text-[11px] text-slate-400">{user.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={signOut}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-white/5 hover:text-white"
          >
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </aside>

      {/* MAIN */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="flex items-center justify-between bg-[#101D32] px-4 py-3 text-white lg:hidden">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-xs font-extrabold text-[#101D32]">
              SPS
            </div>
            <span className="text-sm font-bold">SPS AI Assistant</span>
          </div>
          <button
            type="button"
            onClick={signOut}
            aria-label="Logout"
            className="rounded-lg p-2 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <LogOut size={18} />
          </button>
        </header>

        <main className="flex-1 px-4 py-8 sm:px-8 lg:px-12 lg:py-10">
          <div className="mx-auto w-full max-w-3xl">
            {/* Approved banner */}
            {!user.hasGeminiKey && (
              <div className="mb-6 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4">
                <CheckCircle2 size={22} className="mt-0.5 shrink-0 text-emerald-600" />
                <div>
                  <p className="text-sm font-semibold text-emerald-900">
                    Your account has been approved
                  </p>
                  <p className="mt-0.5 text-sm text-emerald-800/80">
                    One last step: add your Gemini API key to start using SPS AI
                    Assistant.
                  </p>
                </div>
              </div>
            )}

            {/* Progress */}
            <div className="mb-6 rounded-2xl border border-slate-200 bg-white px-4 py-5 sm:px-8">
              <ol className="flex items-start justify-between">
                {STEPS.map((step, index) => {
                  const done = index < 2 || (index === 2 && user.hasGeminiKey);
                  const current = index === 2 && !user.hasGeminiKey;
                  const Icon = step.icon;

                  return (
                    <li
                      key={step.label}
                      className="relative flex flex-1 flex-col items-center text-center"
                    >
                      {index > 0 && (
                        <span
                          aria-hidden
                          className={`absolute right-1/2 top-4 h-0.5 w-full ${
                            done || current ? "bg-emerald-500" : "bg-slate-200"
                          }`}
                        />
                      )}

                      <span
                        className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full ring-4 ring-white ${
                          done
                            ? "bg-emerald-500 text-white"
                            : current
                            ? "bg-[#13296B] text-white"
                            : "bg-slate-200 text-slate-400"
                        }`}
                      >
                        {done ? <Check size={15} /> : <Icon size={15} />}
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

            {/* Main card */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_10px_40px_rgba(16,29,50,0.06)]">
              <div className="flex flex-col gap-4 border-b border-slate-100 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
                <div className="flex items-center gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#13296B]/10 text-[#13296B]">
                    <KeyRound size={24} />
                  </div>
                  <div>
                    <h1 className="text-xl font-bold tracking-tight text-[#101D32]">
                      Gemini API Key Configuration
                    </h1>
                    <p className="mt-0.5 text-sm text-slate-500">
                      Add your own Gemini API key to use the AI assistant.
                    </p>
                  </div>
                </div>

                <span
                  className={`inline-flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${
                    user.hasGeminiKey
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-700"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      user.hasGeminiKey ? "bg-emerald-500" : "bg-amber-500"
                    }`}
                  />
                  {user.hasGeminiKey ? "Key configured" : "Not configured"}
                </span>
              </div>

              <div className="space-y-6 p-6 sm:p-8">
                {/* Guide */}
                {!user.hasGeminiKey && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="text-sm font-bold text-[#101D32]">
                        How to get your key
                      </h2>
                      <a
                        href="https://aistudio.google.com/apikey"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-800"
                      >
                        Google AI Studio
                        <ExternalLink size={13} />
                      </a>
                    </div>

                    <ol className="mt-4 space-y-3">
                      {GUIDE.map((text, index) => (
                        <li
                          key={text}
                          className="flex items-start gap-3 text-sm text-slate-600"
                        >
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#13296B] text-[11px] font-bold text-white">
                            {index + 1}
                          </span>
                          {text}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                {user.hasGeminiKey && (
                  <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-800">
                    <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
                    A key is already saved for your account. Enter a new one below
                    to replace it.
                  </div>
                )}

                {/* Form */}
                <form onSubmit={handleSave} className="space-y-4" noValidate>
                  <div>
                    <label
                      htmlFor="gemini-key"
                      className="mb-2 block text-sm font-semibold text-slate-700"
                    >
                      {user.hasGeminiKey ? "New Gemini API key" : "Gemini API key"}
                    </label>

                    <div className="relative">
                      <Lock
                        size={18}
                        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                      />
                      <input
                        id="gemini-key"
                        type={show ? "text" : "password"}
                        value={apiKey}
                        onChange={(e) => setApiKey(e.target.value)}
                        placeholder="Enter your Gemini API key..."
                        autoComplete="off"
                        spellCheck={false}
                        disabled={saving}
                        className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-12 font-mono text-sm text-[#101D32] outline-none transition placeholder:font-sans placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 disabled:bg-slate-50"
                      />
                      <button
                        type="button"
                        onClick={() => setShow((v) => !v)}
                        aria-label={show ? "Hide API key" : "Show API key"}
                        className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-[#101D32]"
                      >
                        {show ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 rounded-xl bg-emerald-50 px-4 py-3.5 text-xs leading-5 text-emerald-900">
                    <ShieldCheck size={17} className="mt-0.5 shrink-0 text-emerald-600" />
                    <p>
                      Your API key will be encrypted and stored securely. It will
                      never be exposed in the frontend.
                    </p>
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                    >
                      <AlertCircle size={18} className="mt-0.5 shrink-0" />
                      {error}
                    </div>
                  )}

                  {success && (
                    <div
                      role="status"
                      className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
                    >
                      <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
                      {success}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="submit"
                      disabled={saving || apiKey.trim().length < 20}
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#13296B] px-6 text-sm font-semibold text-white shadow-lg shadow-[#13296B]/20 transition hover:bg-[#0E1F54] focus:outline-none focus:ring-4 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none"
                    >
                      {saving ? (
                        <>
                          <Loader2 size={17} className="animate-spin" />
                          Verifying key...
                        </>
                      ) : (
                        "Save API Key"
                      )}
                    </button>

                    {user.hasGeminiKey && !confirmRemove && (
                      <button
                        type="button"
                        onClick={() => setConfirmRemove(true)}
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-[#101D32] transition hover:border-slate-400 hover:bg-slate-50"
                      >
                        <Trash2 size={16} />
                        Remove
                      </button>
                    )}

                    {user.hasGeminiKey && (
                      <button
                        type="button"
                        onClick={() => router.push("/CallSessions")}
                        className="inline-flex h-11 items-center justify-center rounded-xl px-4 text-sm font-semibold text-blue-600 transition hover:text-blue-800"
                      >
                        Go to Sessions →
                      </button>
                    )}
                  </div>

                  {confirmRemove && (
                    <div className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-sm text-red-800">
                        Remove your key? You will not be able to start sessions
                        until you add a new one.
                      </p>
                      <div className="flex shrink-0 gap-2">
                        <button
                          type="button"
                          onClick={handleRemove}
                          disabled={removing}
                          className="inline-flex h-9 items-center gap-2 rounded-lg bg-red-600 px-4 text-xs font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
                        >
                          {removing && <Loader2 size={14} className="animate-spin" />}
                          Yes, remove
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRemove(false)}
                          disabled={removing}
                          className="h-9 rounded-lg border border-red-200 bg-white px-4 text-xs font-semibold text-red-700 hover:bg-red-100"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </form>
              </div>
            </div>

            <p className="mt-6 text-center text-xs text-slate-400">
              © 2026 Software Productivity Strategists. All rights reserved.
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}