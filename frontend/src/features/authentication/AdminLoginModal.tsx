
"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";

import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldCheck,
  User,
  X,
} from "lucide-react";

import { adminApi } from "@/src/features/admin/adminApi";

type AdminLoginModalProps = {
  isOpen: boolean;
  onClose: () => void;
};

export default function AdminLoginModal({
  isOpen,
  onClose,
}: AdminLoginModalProps) {
  const router = useRouter();
  const usernameRef = useRef<HTMLInputElement>(null);

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function resetForm() {
    setError("");
    setUsername("");
    setPassword("");
    setShowPassword(false);
  }

  function handleClose() {
    if (loading) return;

    resetForm();
    onClose();
  }

  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !loading) {
        resetForm();
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    usernameRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, loading]);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (loading) return;

    setLoading(true);
    setError("");

    try {
      await adminApi.login(username.trim(), password);

      resetForm();
      onClose();

      router.replace("/admin");

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to connect to the server."
      );
    } finally {
      setLoading(false);
    }
  }

  if (!isOpen) return null;

  const inputClass =
    "w-full rounded-lg border border-slate-300 bg-white py-3 pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#13296B] focus:ring-4 focus:ring-[#13296B]/10 disabled:cursor-not-allowed disabled:bg-slate-100";

  return (
    <div
      className="fixed inset-0 z-[2000] flex items-center justify-center bg-[#0E1F54]/60 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          handleClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-login-title"
        className="relative w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="relative bg-[#0E1F54] px-6 pb-7 pt-6 sm:px-8">
          <div className="absolute -right-16 -top-16 h-44 w-44 rounded-full bg-blue-400/20 blur-3xl" />

          <button
            type="button"
            onClick={handleClose}
            disabled={loading}
            aria-label="Close login modal"
            className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-lg text-blue-100 transition hover:bg-white/10 disabled:opacity-50"
          >
            <X size={20} />
          </button>

          <span className="relative flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 text-white ring-1 ring-white/20">
            <ShieldCheck size={24} />
          </span>

          <h2
            id="admin-login-title"
            className="relative mt-5 text-2xl font-bold tracking-tight text-white"
          >
            Admin login
          </h2>

          <p className="relative mt-1.5 text-sm leading-6 text-blue-100">
            Sign in with your administrator account to open the admin panel.
          </p>
        </div>

        {/* Login Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-5 px-6 py-7 sm:px-8"
        >
          {/* Username */}
          <div>
            <label
              htmlFor="admin-username"
              className="mb-1.5 block text-sm font-semibold text-slate-800"
            >
              Username
            </label>

            <div className="relative">
              <User
                size={18}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                ref={usernameRef}
                id="admin-username"
                name="username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(event) =>
                  setUsername(event.target.value)
                }
                placeholder="Enter your username"
                required
                disabled={loading}
                className={inputClass}
              />
            </div>
          </div>

          {/* Password */}
          <div>
            <label
              htmlFor="admin-password"
              className="mb-1.5 block text-sm font-semibold text-slate-800"
            >
              Password
            </label>

            <div className="relative">
              <Lock
                size={18}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                id="admin-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(event) =>
                  setPassword(event.target.value)
                }
                placeholder="Enter your password"
                required
                disabled={loading}
                className={`${inputClass} pr-11`}
              />

              <button
                type="button"
                onClick={() =>
                  setShowPassword((value) => !value)
                }
                disabled={loading}
                aria-label={
                  showPassword ? "Hide password" : "Show password"
                }
                className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"
              >
                {showPassword ? (
                  <EyeOff size={18} />
                ) : (
                  <Eye size={18} />
                )}
              </button>
            </div>
          </div>

          {/* Error */}
          {error && (
            <div
              role="alert"
              aria-live="polite"
              className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm leading-5 text-red-700"
            >
              <AlertCircle size={18} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Buttons */}
          <div className="flex gap-3 pt-1">
            <button
              type="submit"
              disabled={
                loading ||
                !username.trim() ||
                !password
              }
              className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-[#13296B] px-4 text-sm font-semibold text-white transition hover:bg-[#0E1F54] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  Signing in...
                </>
              ) : (
                "Sign in"
              )}
            </button>

            <button
              type="button"
              onClick={handleClose}
              disabled={loading}
              className="inline-flex h-12 items-center justify-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              Cancel
            </button>
          </div>

          <p className="flex items-center justify-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck size={14} className="text-[#1E3A8A]" />
            Authorised administrators only
          </p>
        </form>
      </div>
    </div>
  );
}
