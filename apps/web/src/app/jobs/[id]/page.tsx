import { JobDetailView } from "@/components/jobs/job-detail-view";
import { ProtectedPage } from "@/components/layout/protected-page";

type JobDetailPageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function JobDetailPage({ params }: JobDetailPageProps) {
  const { id } = await params;

  return (
    <ProtectedPage
      title="Job detail"
      description="Review assignments, adjust metadata, update status, and follow the job timeline."
    >
      <JobDetailView jobId={id} />
    </ProtectedPage>
  );
}
