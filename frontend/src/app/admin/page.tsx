
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import AdminDashboard from "@/src/features/admin/components/AdminDashboard";
import { adminApi } from "@/src/features/admin/adminApi";

export default function AdminPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;

    async function verifyAdmin() {
      try {
        await adminApi.checkSession();

        if (active) {
          setReady(true);
        }
      } catch {
        if (active) {
          router.replace("/");
        }
      }
    }

    verifyAdmin();

    return () => {
      active = false;
    };
  }, [router]);

  if (!ready) return null;

  return <AdminDashboard />;
}
