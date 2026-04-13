import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ProtectedPage } from "@/components/layout/protected-page";

export default function DashboardPage() {
  return (
    <ProtectedPage
      title="Dashboard"
      description="Manager view of live shop operations, delayed jobs, workload, and daily priorities."
      allowedRoles={["owner", "manager"]}
    >
      <DashboardShell />
    </ProtectedPage>
  );
}
