"use client";

import { useAuth } from "@/components/shared/auth-provider";
import { canViewManagerDashboard } from "@/lib/auth/permissions";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function HomePage() {
  const { status, user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === "authenticated" && user) {
      router.replace(canViewManagerDashboard(user.role) ? "/dashboard" : "/jobs");
      return;
    }

    if (status === "unauthenticated") {
      router.replace("/login");
    }
  }, [router, status, user]);

  return null;
}
