import { ProtectedPage } from "@/components/layout/protected-page";
import Link from "next/link";

export default function EstimatesPage() {
  return (
    <ProtectedPage
      title="Estimates"
      description="Estimate drafting lives inside each job, with dedicated detail pages for version review and approval."
    >
      <PlaceholderCard
        heading="Open estimates from the job workflow"
        copy="Create the first estimate from a job detail page, then open each version in its own estimate detail view."
      />
    </ProtectedPage>
  );
}

function PlaceholderCard({ heading, copy }: { heading: string; copy: string }) {
  return (
    <div className="rounded-[2rem] border border-slate-200 bg-slate-50 p-6">
      <h2 className="text-2xl font-semibold text-slate-900">{heading}</h2>
      <p className="mt-3 text-slate-600">{copy}</p>
      <Link
        className="mt-5 inline-flex rounded-full border border-slate-300 px-4 py-2 text-sm font-medium text-slate-800 transition hover:bg-white"
        href="/jobs"
      >
        Back to jobs
      </Link>
    </div>
  );
}
