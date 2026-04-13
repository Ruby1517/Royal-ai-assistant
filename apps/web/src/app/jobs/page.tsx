import { JobsWorkspace } from "@/components/jobs/jobs-workspace";
import { ProtectedPage } from "@/components/layout/protected-page";

export default function JobsPage() {
  return (
    <ProtectedPage
      title="Jobs"
      description="Track repair intake, assignments, lifecycle status, and daily workload from one queue."
    >
      <JobsWorkspace />
    </ProtectedPage>
  );
}
