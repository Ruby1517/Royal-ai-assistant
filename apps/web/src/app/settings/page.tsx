import { ProtectedPage } from "@/components/layout/protected-page";

export default function SettingsPage() {
  return (
    <ProtectedPage
      title="Settings"
      description="Admin-style controls are visible only to owner and manager roles."
      allowedRoles={["owner", "manager"]}
    >
      <div className="rounded-[2rem] border border-slate-200 bg-slate-50 p-6">
        <h2 className="text-2xl font-semibold text-slate-900">Role-restricted area</h2>
        <p className="mt-3 text-slate-600">
          This placeholder confirms route-level role gating in the frontend for manager and owner
          users.
        </p>
      </div>
    </ProtectedPage>
  );
}
