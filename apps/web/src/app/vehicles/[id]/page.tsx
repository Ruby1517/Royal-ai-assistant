import { ProtectedPage } from "@/components/layout/protected-page";
import { VehicleDetailView } from "@/components/vehicles/vehicle-detail-view";

type VehicleDetailPageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function VehicleDetailPage({ params }: VehicleDetailPageProps) {
  const { id } = await params;

  return (
    <ProtectedPage
      title="Vehicle Detail"
      description="Review and update the intake vehicle record linked to a customer."
    >
      <VehicleDetailView vehicleId={id} />
    </ProtectedPage>
  );
}
