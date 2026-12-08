"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiRequestError } from "../../lib/api";
import {
  authService,
  getNextRoute,
  type AuthUser,
} from "../services/auth.service";

// pending : sirf un users ke liye jo approved nahi hain
// apikey  : approved users (key add ya change karne ke liye)
// app     : approved + Gemini key wale users
export type GuardStage = "pending" | "apikey" | "app";

function isAllowed(stage: GuardStage, user: AuthUser) {
  if (stage === "pending") return user.status !== "approved";
  if (stage === "apikey") return user.status === "approved";
  return user.status === "approved" && user.hasGeminiKey;
}

export function useAccessGuard(stage: GuardStage, pollMs = 0) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(false);

  const check = useCallback(async () => {
    try {
      const me = await authService.me();

      if (!isAllowed(stage, me)) {
        router.replace(getNextRoute(me));
        return;
      }

      setUser(me);
      setReady(true);
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 401) {
        router.replace("/login");
      }
      // Network error par polling mein kuch nahi karte, agli dafa dobara check hoga
    }
  }, [stage, router]);

  useEffect(() => {
    check();

    if (!pollMs) return;
    const timer = setInterval(check, pollMs);
    return () => clearInterval(timer);
  }, [check, pollMs]);

  return { user, ready, refresh: check };
}