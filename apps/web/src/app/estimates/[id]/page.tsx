import { EstimateDetailView } from "@/components/estimates/estimate-detail-view";
import { ProtectedPage } from "@/components/layout/protected-page";

type EstimateDetailPageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function EstimateDetailPage({ params }: EstimateDetailPageProps) {
  const { id } = await params;

  return (
    <ProtectedPage
      title="Estimate detail"
      description="Review estimate versions, adjust draft amounts, and approve completed drafts."
    >
      <EstimateDetailView estimateId={id} />
    </ProtectedPage>
  );
}
