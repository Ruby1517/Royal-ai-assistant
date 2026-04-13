import { CustomersWorkspace } from "@/components/customers/customers-workspace";
import { ProtectedPage } from "@/components/layout/protected-page";

export default function CustomersPage() {
  return (
    <ProtectedPage
      title="Customers"
      description="Search, create, and maintain customer records before jobs and intake are opened."
    >
      <CustomersWorkspace />
    </ProtectedPage>
  );
}
