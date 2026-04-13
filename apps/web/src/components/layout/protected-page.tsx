"use client";

import { useAuth } from "@/components/shared/auth-provider";
import type { UserRole } from "@/lib/auth/types";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

type ProtectedPageProps = Readonly<{
  title: string;
  description: string;
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}>;

const COMMON_STAFF_LINKS = [
  { href: "/customers", label: "Customers" },
  { href: "/jobs", label: "Jobs" },
  { href: "/tasks", label: "My Tasks" },
  { href: "/estimates", label: "Estimates" },
] as const;

export function ProtectedPage({ title, description, children, allowedRoles }: ProtectedPageProps) {
  const { status, user, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [pathname, router, status]);

  if (status === "loading") {
    return <LoadingState />;
  }

  if (!user) {
    return <LoadingState />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-16">
        <div className="rounded-[2rem] border border-amber-200 bg-amber-50 p-8">
          <p className="text-sm uppercase tracking-[0.2em] text-amber-700">Access denied</p>
          <h1 className="mt-3 text-3xl font-semibold text-slate-900">
            Your role does not have access to this page.
          </h1>
          <p className="mt-3 text-slate-600">This area is reserved for owner and manager roles.</p>
          <Link
            className="mt-6 inline-flex rounded-full bg-slate-900 px-5 py-3 text-sm font-medium text-white"
            href="/dashboard"
          >
            Back to dashboard
          </Link>
        </div>
      </main>
    );
  }

  const navLinks =
    user.role === "owner" || user.role === "manager"
      ? [
          { href: "/dashboard", label: "Dashboard" },
          ...COMMON_STAFF_LINKS,
          { href: "/settings", label: "Settings" },
        ]
      : COMMON_STAFF_LINKS;

  return (
    <main className="min-h-screen bg-hero-grid bg-hero-grid">
      <div className="mx-auto grid min-h-screen max-w-7xl gap-6 px-6 py-8 lg:grid-cols-[260px_minmax(0,1fr)] lg:px-8">
        <aside className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-halo">
          <p className="text-xs uppercase tracking-[0.28em] text-royal-700">Royal AI</p>
          <h2 className="mt-2 text-2xl font-semibold text-ink">{user.fullName}</h2>
          <p className="mt-1 text-sm text-slate-500">{user.email}</p>
          <p className="mt-4 inline-flex rounded-full bg-royal-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-royal-700">
            Role: {user.role.replace("_", " ")}
          </p>

          <nav className="mt-8 space-y-2">
            {navLinks.map((link) => {
              const isActive = pathname === link.href;

              return (
                <Link
                  className={`block rounded-2xl px-4 py-3 text-sm font-medium transition ${
                    isActive
                      ? "bg-slate-950 text-white"
                      : "bg-slate-50 text-slate-700 hover:bg-slate-100"
                  }`}
                  href={link.href}
                  key={link.href}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <button
            className="mt-8 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            onClick={() => {
              void logout().then(() => router.replace("/login"));
            }}
            type="button"
          >
            Log out
          </button>
        </aside>

        <section className="rounded-[2rem] border border-slate-200 bg-white p-8 shadow-halo">
          <header className="mb-8">
            <p className="text-xs uppercase tracking-[0.24em] text-royal-700">Protected area</p>
            <h1 className="mt-2 text-4xl font-semibold text-ink">{title}</h1>
            <p className="mt-3 max-w-2xl text-slate-600">{description}</p>
          </header>

          {children}
        </section>
      </div>
    </main>
  );
}

function LoadingState() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl items-center justify-center px-6">
      <div className="rounded-[2rem] border border-slate-200 bg-white px-8 py-6 shadow-halo">
        <p className="text-sm uppercase tracking-[0.24em] text-royal-700">Authenticating</p>
        <p className="mt-2 text-slate-600">Checking your session...</p>
      </div>
    </main>
  );
}
