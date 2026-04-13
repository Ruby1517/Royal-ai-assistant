import { CustomerDetailView } from "@/components/customers/customer-detail-view";
import { ProtectedPage } from "@/components/layout/protected-page";

type CustomerDetailPageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function CustomerDetailPage({ params }: CustomerDetailPageProps) {
  const { id } = await params;

  return (
    <ProtectedPage
      title="Customer Detail"
      description="Review customer contact information and the vehicles linked to this record."
    >
      <CustomerDetailView customerId={id} />
    </ProtectedPage>
  );
}
