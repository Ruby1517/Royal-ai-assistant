import { LoginForm } from "@/components/forms/login-form";

type LoginPageProps = {
  searchParams?: Promise<{
    next?: string;
  }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const nextPath = getSafeNextPath(resolvedSearchParams?.next);

  return (
    <main className="min-h-screen bg-hero-grid bg-hero-grid">
      <section className="mx-auto flex min-h-screen max-w-6xl items-center px-6 py-10 lg:px-8">
        <div className="grid w-full gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-[2.5rem] border border-slate-200 bg-white p-10 shadow-halo">
            <p className="text-xs uppercase tracking-[0.28em] text-royal-700">Week 2</p>
            <h1 className="mt-3 text-5xl font-semibold tracking-tight text-ink">
              Secure access for the Royal Auto Collision platform.
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-7 text-slate-600">
              Sign in to access the operational dashboard, customer workflows, estimates, and
              messaging tools. Navigation is role-aware and protected by the backend auth layer.
            </p>
          </div>

          <div className="rounded-[2.5rem] border border-slate-200 bg-white p-8 shadow-halo">
            <p className="text-sm uppercase tracking-[0.24em] text-slate-500">Login</p>
            <h2 className="mt-2 text-3xl font-semibold text-slate-950">Welcome back</h2>
            <p className="mt-3 text-sm text-slate-500">
              Use the seeded owner credentials for local development.
            </p>
            <div className="mt-8">
              <LoginForm nextPath={nextPath} />
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

function getSafeNextPath(nextPath?: string) {
  if (!nextPath || !nextPath.startsWith("/") || nextPath.startsWith("//")) {
    return "/jobs";
  }

  return nextPath;
}
