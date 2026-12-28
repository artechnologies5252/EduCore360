
import ModulePage from "@/components/dashboard/module-page";
import { requireSchoolWorkspaceRole } from "@/lib/auth/require-user-context";

export default async function Page() {
  await requireSchoolWorkspaceRole([
    "school_admin",
    "principal",
    "bursar",
    "student",
    "parent",
  ]);

  return (
    <ModulePage
      title="Fees & Payments"
      description="Manage fee structures, invoices, payments and allocations with controlled financial workflows."
      capabilities={[
        "Fee categories and structures",
        "Student invoices",
        "Payment recording",
        "Payment allocation and reconciliation",
      ]}
    />
  );
}
